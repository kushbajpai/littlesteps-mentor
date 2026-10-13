import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/page-placeholder";
import { BasicsFields, GoalFields, InterestFields, NotesFields } from "@/components/child-fields";
import {
  childQuery,
  childToDraft,
  draftError,
  draftToInput,
  updateChild,
  type ChildDraft,
  type Reminders,
} from "@/lib/child";
import { supabase } from "@/integrations/supabase/client";
import { Download, Lock, Trash2 } from "lucide-react";
import { Notice } from "@/components/ls/bits";
import { ACTIVITIES, CATEGORIES, CONFIG } from "@/content";
import { deleteMyAccount } from "@/lib/ai.functions";
import { todayKey, validateContent } from "@/lib/engine";
import { saveFile } from "@/lib/files";

export const Route = createFileRoute("/_authenticated/_app/profile")({
  head: () => ({
    meta: [
      { title: "Profile & Settings · LittleSteps" },
      { name: "description", content: "Edit your child's profile and preferences." },
    ],
  }),
  component: Profile,
});

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card-soft space-y-4 p-5">
      <h2 className="text-xl">{title}</h2>
      {children}
    </section>
  );
}

const REMINDER_LABELS: Record<keyof Reminders, string> = {
  school: "School reminders",
  weekly: "Weekly summary",
  habits: "Habit nudges",
};

function Profile() {
  const { data: child } = useSuspenseQuery(childQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<ChildDraft>(() => childToDraft(child!));
  const [saving, setSaving] = useState(false);
  const set = (p: Partial<ChildDraft>) => setDraft((d) => ({ ...d, ...p }));

  async function save() {
    const err = draftError(draft);
    if (err) {
      toast.error(err);
      return;
    }
    setSaving(true);
    try {
      const updated = await updateChild(child!.id, draftToInput(draft));
      qc.setQueryData(childQuery.queryKey, updated);
      toast.success("Saved");
    } catch {
      toast.error("Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  async function exportData() {
    const [docs, fb] = await Promise.all([
      supabase.from("user_docs").select("key, data, updated_at"),
      supabase.from("feedback").select("overall, parts, comment, updated_at"),
    ]);
    if (docs.error) {
      toast.error("Couldn't export. Please try again.");
      return;
    }
    const out = {
      app: CONFIG.productName,
      exportedAt: new Date().toISOString(),
      child,
      documents: Object.fromEntries((docs.data ?? []).map((d) => [d.key, d.data])),
      feedback: fb.data ?? [],
    };
    const r = await saveFile(
      new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }),
      `littlesteps-data-${todayKey()}.json`,
    );
    if (r !== "cancelled") toast.success("Your data is ready");
  }

  async function deleteEverything() {
    if (!confirm("Delete your child's profile and everything you've saved? This can't be undone."))
      return;
    const { error } = await supabase.rpc("delete_my_data");
    if (error) {
      toast.error("Couldn't delete. Please try again.");
      return;
    }
    qc.removeQueries({ queryKey: ["doc"] });
    qc.removeQueries({ queryKey: ["feedback"] });
    qc.setQueryData(childQuery.queryKey, null);
    toast.success("Everything was deleted");
    navigate({ to: "/onboarding", replace: true });
  }

  async function deleteAccount() {
    if (
      !confirm("Delete your account and all your data? You'll be signed out. This can't be undone.")
    )
      return;
    try {
      await supabase.rpc("delete_my_data");
      await deleteMyAccount();
      await signOut();
    } catch {
      toast.error("Couldn't delete your account. Please try again.");
    }
  }

  const issues = validateContent(ACTIVITIES).length;

  return (
    <div className="space-y-5">
      <PageHeader title="Profile & Settings" subtitle="Update anything, anytime." />
      <Section title="About your child">
        <BasicsFields draft={draft} set={set} />
      </Section>
      <Section title="Interests & time">
        <InterestFields draft={draft} set={set} />
      </Section>
      <Section title="Focus, school & language">
        <GoalFields draft={draft} set={set} />
      </Section>
      <Section title="Notes">
        <NotesFields draft={draft} set={set} />
      </Section>
      <Section title="Reminders">
        {(Object.keys(REMINDER_LABELS) as (keyof Reminders)[]).map((k) => (
          <label key={k} className="flex min-h-11 items-center justify-between gap-3">
            <span>{REMINDER_LABELS[k]}</span>
            <Switch
              checked={draft.reminders[k]}
              onCheckedChange={(v) => set({ reminders: { ...draft.reminders, [k]: v } })}
            />
          </label>
        ))}
      </Section>
      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
        <Button size="lg" variant="outline" onClick={signOut}>
          Sign out
        </Button>
      </div>
      <Section title="Privacy and your data">
        <Notice kind="calm" icon={Lock} title="Where your data lives">
          Saved privately to your account. People you share the app with have their own separate
          space and can't see yours.
        </Notice>
        <ul className="list-disc space-y-1.5 pl-5 text-sm">
          <li>
            We store only what you enter: nickname, age, interests, goals, notes and activity
            history. No photos, recordings or school names are required.
          </li>
          <li>
            Coach questions and school notes are sent to an AI model to generate answers. The coach
            uses your child's profile only if you allow it.
          </li>
          <li>School photos are read once and never stored.</li>
          <li>There are no ads, no public profiles and no comparisons with other children.</li>
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportData}>
            <Download aria-hidden />
            Export my data
          </Button>
          <Button variant="destructive" onClick={deleteEverything}>
            <Trash2 aria-hidden />
            Delete everything
          </Button>
          <Button variant="ghost" className="text-destructive" onClick={deleteAccount}>
            Delete my account
          </Button>
        </div>
      </Section>
      <details className="card-soft p-5" id="about-library">
        <summary className="cursor-pointer font-semibold">About the activity library</summary>
        <div className="mt-3 space-y-2 text-sm">
          <p>
            {ACTIVITIES.length} activities across {CATEGORIES.length} areas. Each one passes
            automatic checks for complete instructions, age range, duplicate titles, unsafe wording
            and missing safety notes
            {issues ? ` (${issues} currently need attention)` : " (all passing)"}.
          </p>
          <p>
            Activities are drafted from widely used early-childhood practice and are waiting for
            sign-off by a qualified early-childhood professional.
          </p>
          <p>
            Daily tips come from this curated library. AI is used for coaching and reading school
            notes, never to invent daily activities.
          </p>
        </div>
      </details>
      <p className="text-sm text-muted-foreground">
        {CONFIG.productName} offers general parenting ideas and isn't a substitute for advice from
        your paediatrician or a qualified specialist.
      </p>
    </div>
  );
}
