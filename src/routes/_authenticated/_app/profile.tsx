import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/page-placeholder";
import { BasicsFields, GoalFields, InterestFields, NotesFields } from "@/components/child-fields";
import { childQuery, childToDraft, draftError, draftToInput, updateChild, type ChildDraft, type Reminders } from "@/lib/child";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/_app/profile")({
  head: () => ({ meta: [{ title: "Profile & Settings · LittleSteps" }, { name: "description", content: "Edit your child's profile and preferences." }] }),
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
    if (err) { toast.error(err); return; }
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

  return (
    <div className="space-y-5">
      <PageHeader title="Profile & Settings" subtitle="Update anything, anytime." />
      <Section title="About your child"><BasicsFields draft={draft} set={set} /></Section>
      <Section title="Interests & time"><InterestFields draft={draft} set={set} /></Section>
      <Section title="Focus, school & language"><GoalFields draft={draft} set={set} /></Section>
      <Section title="Notes"><NotesFields draft={draft} set={set} /></Section>
      <Section title="Reminders">
        {(Object.keys(REMINDER_LABELS) as (keyof Reminders)[]).map((k) => (
          <label key={k} className="flex min-h-11 items-center justify-between gap-3">
            <span>{REMINDER_LABELS[k]}</span>
            <Switch checked={draft.reminders[k]}
              onCheckedChange={(v) => set({ reminders: { ...draft.reminders, [k]: v } })} />
          </label>
        ))}
      </Section>
      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
        <Button size="lg" variant="outline" onClick={signOut}>Sign out</Button>
      </div>
    </div>
  );
}
