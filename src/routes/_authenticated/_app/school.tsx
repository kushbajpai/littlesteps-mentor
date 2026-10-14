import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Download,
  Heart,
  Plus,
  School as SchoolIcon,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, Empty, Notice } from "@/components/ls/bits";
import { Field } from "@/components/child-fields";
import { readSchoolNote } from "@/lib/ai.functions";
import { useDoc } from "@/lib/docs";
import { useFamily } from "@/lib/family";
import { photoToDataUrl, practicePng, saveFile } from "@/lib/files";
import {
  ASSIGNMENT_TYPES,
  assignmentTemplate,
  daysBetween,
  formatDate,
  practiceSheet,
  practiceLevelFor,
  PRACTICE_LEVELS,
  PRACTICE_THEMES,
  ageLabel,
  todayKey,
  uid,
  type Assignment,
  type SheetKind,
} from "@/lib/engine";

export const Route = createFileRoute("/_authenticated/_app/school")({
  head: () => ({
    meta: [
      { title: "School Companion · LittleSteps" },
      { name: "description", content: "Turn school notes into a plan your child can lead." },
    ],
  }),
  validateSearch: z.object({ open: z.string().optional() }),
  component: School,
});

const typeLabel = (id: string) => ASSIGNMENT_TYPES.find((t) => t.id === id)?.label ?? "";
const AI_ERRORS: Record<string, string> = {
  daily_limit: "You've used today's AI help. Use “Create a plan” instead, or try again tomorrow.",
  busy: "The AI is busy right now. Try again later, or use “Create a plan”.",
  invalid_json: "The note couldn't be turned into a plan. Try again, or use “Create a plan”.",
  ai_unavailable: "Reading notes with AI isn't available right now. Use “Create a plan” instead.",
  no_credits: "Reading notes with AI isn't available right now. Use “Create a plan” instead.",
};

function School() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const school = useDoc("school");
  const [creating, setCreating] = useState(false);
  const openId = search.open;
  const setOpen = (id?: string) => {
    navigate({ search: id ? { open: id } : {} });
    window.scrollTo(0, 0);
  };
  const list = school.value.assignments;
  const tk = todayKey();

  if (openId) return <Detail item={list.find((x) => x.id === openId)} onBack={() => setOpen()} />;

  const open = list
    .filter((x) => !x.done)
    .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
  const done = list.filter((x) => x.done);
  return (
    <div className="flex flex-col gap-5">
      <section>
        <h1 className="text-3xl">School Companion</h1>
        <p className="mt-1 text-muted-foreground">
          Turn school notes into a plan your child can lead, with the right amount of help from you.
        </p>
      </section>
      {creating ? (
        <NewForm
          onCancel={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            setOpen(id);
          }}
        />
      ) : (
        <Button className="self-start" onClick={() => setCreating(true)}>
          <Plus aria-hidden />
          Add a school activity
        </Button>
      )}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl">Coming up</h2>
        {open.length ? (
          open.map((x) => <Row key={x.id} x={x} tk={tk} onOpen={setOpen} />)
        ) : (
          <Empty icon={SchoolIcon}>
            Nothing due. When school sends a project, worksheet or theme day, add it here.
          </Empty>
        )}
      </section>
      {done.length > 0 && (
        <details className="card-soft p-5" id="school-done">
          <summary className="cursor-pointer font-semibold">Finished ({done.length})</summary>
          <div className="mt-3 flex flex-col gap-3">
            {done.map((x) => (
              <Row key={x.id} x={x} tk={tk} onOpen={setOpen} />
            ))}
          </div>
        </details>
      )}
      <PracticeSheets />
    </div>
  );
}

function Row({ x, tk, onOpen }: { x: Assignment; tk: string; onOpen: (id: string) => void }) {
  const days = x.dueDate ? daysBetween(tk, x.dueDate) : null;
  const due =
    days == null
      ? "No due date"
      : days < 0
        ? `Was due ${formatDate(x.dueDate)}`
        : days === 0
          ? "Due today"
          : days === 1
            ? "Due tomorrow"
            : `Due in ${days} days`;
  const tone = x.done
    ? "bg-mint text-mint-ink"
    : days != null && days >= 0 && days <= 2
      ? "bg-peach text-peach-ink"
      : "bg-blue text-blue-ink";
  return (
    <button
      className="card-soft flex flex-col gap-1.5 p-4 text-left"
      onClick={() => onOpen(x.id)}
      data-testid="assignment"
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>
          {x.done ? "Done" : due}
        </span>
        <span className="text-sm text-muted-foreground">
          {x.checklist.filter((c) => c.done).length}/{x.checklist.length} ready
        </span>
      </div>
      <h3 className="text-lg">{x.title}</h3>
      <p className="text-sm text-muted-foreground">{x.subject || typeLabel(x.type)}</p>
    </button>
  );
}

function NewForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (id: string) => void;
}) {
  const school = useDoc("school");
  const [d, setD] = useState({ title: "", type: "", dueDate: "", subject: "", note: "" });
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (p: Partial<typeof d>) => setD({ ...d, ...p });

  function save(plan: Omit<Assignment, "id" | "note" | "done" | "createdAt">) {
    const item: Assignment = {
      ...plan,
      id: uid(),
      note: d.note.trim(),
      done: false,
      createdAt: new Date().toISOString(),
    };
    school.update((s) => {
      s.assignments.push(item);
    });
    onCreated(item.id);
  }

  function withTemplate() {
    if (!d.title.trim()) {
      setError("Give the activity a short name.");
      return;
    }
    const type = d.type || "other";
    const t = assignmentTemplate(type, d.title.trim());
    save({
      title: d.title.trim(),
      subject: d.subject.trim(),
      type,
      dueDate: d.dueDate,
      ...t,
      schoolExpects: d.note.trim().slice(0, 600),
      steps: [],
      ideas: [],
      source: "template",
    });
  }

  async function withAi() {
    if (!d.note.trim() && !photo && !d.title.trim()) {
      setError("Add the school's note, a photo or at least a title so there's something to read.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const image = photo ? await photoToDataUrl(photo) : undefined;
      const text = [
        d.title && `Title given by parent: ${d.title}`,
        d.dueDate && `Due date given by parent: ${d.dueDate}`,
        d.note,
      ]
        .filter(Boolean)
        .join("\n");
      const r = await readSchoolNote({ data: { text, ...(image ? { image } : {}) } });
      if (!r.ok) {
        setError(
          AI_ERRORS[r.code] ??
            "Something went wrong reading the note. Try again, or use “Create a plan”.",
        );
        return;
      }
      const x = r.data;
      const type = d.type || x.type;
      const t = assignmentTemplate(type, x.title);
      const plan = {
        title: d.title.trim() || x.title,
        subject: d.subject.trim() || x.subject,
        type,
        dueDate: d.dueDate || x.dueDate,
        schoolExpects: x.schoolExpects,
        materials: x.materials.length ? x.materials : t.materials,
        parentPrep: x.parentPrep.length ? x.parentPrep : t.parentPrep,
        childCan: x.childCan.length ? x.childCan : t.childCan,
        parentHelp: x.parentHelp.length ? x.parentHelp : t.parentHelp,
        childExplanation: x.childExplanation || t.childExplanation,
        steps: x.steps,
        ideas: x.ideas,
        source: "ai" as const,
        checklist: [] as Assignment["checklist"],
      };
      plan.checklist = [
        ...plan.parentPrep,
        ...plan.materials.map((m) => "Get ready: " + m),
        ...(plan.steps.length ? plan.steps : ["Child works on it"]),
        "Pack it for school",
      ]
        .slice(0, 20)
        .map((text) => ({ text, done: false }));
      save(plan);
    } catch {
      setError("Something went wrong reading the note. Try again, or use “Create a plan”.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="card-soft flex flex-col gap-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        void withAi();
      }}
      data-testid="school-form"
    >
      <h2 className="text-xl">New school activity</h2>
      <Field label="What is it?" htmlFor="sa-title">
        <input
          id="sa-title"
          className="field"
          maxLength={120}
          placeholder="e.g. Draw my family, Fruit day, Leaf collage"
          value={d.title}
          onChange={(e) => set({ title: e.target.value })}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" htmlFor="sa-type">
          <select
            id="sa-type"
            className="field"
            value={d.type}
            onChange={(e) => set({ type: e.target.value })}
          >
            <option value="">Not sure (work it out from the note)</option>
            {ASSIGNMENT_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Due date" htmlFor="sa-due">
          <input
            id="sa-due"
            type="date"
            className="field"
            value={d.dueDate}
            onChange={(e) => set({ dueDate: e.target.value })}
          />
        </Field>
      </div>
      <Field label="Subject (optional)" htmlFor="sa-subject">
        <input
          id="sa-subject"
          className="field"
          maxLength={60}
          value={d.subject}
          onChange={(e) => set({ subject: e.target.value })}
        />
      </Field>
      <Field
        label="The school's note"
        htmlFor="sa-note"
        hint="Paste or type the instructions. They're only used to plan this activity."
      >
        <textarea
          id="sa-note"
          className="field min-h-28"
          maxLength={6000}
          value={d.note}
          onChange={(e) => set({ note: e.target.value })}
        />
      </Field>
      <Field
        label="Photo of the note or worksheet (optional)"
        htmlFor="sa-photo"
        hint="Read once to plan the activity, then discarded. It isn't stored."
      >
        <input
          id="sa-photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="text-sm"
          onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
        />
      </Field>
      {busy && <p className="text-muted-foreground">Reading the note and building a plan…</p>}
      {error && <Notice kind="warn">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          <Sparkles aria-hidden />
          Read it and make a plan
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={withTemplate}>
          Create a plan without AI
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Detail({ item: x, onBack }: { item: Assignment | undefined; onBack: () => void }) {
  const school = useDoc("school");
  const { child } = useFamily();
  const [step, setStep] = useState("");
  if (!x)
    return (
      <Empty icon={SchoolIcon}>
        <p>That school activity was deleted.</p>
        <Button className="mt-2" variant="outline" onClick={onBack}>
          Back
        </Button>
      </Empty>
    );
  const edit = (fn: (a: Assignment) => void) =>
    school.update((s) => {
      const a = s.assignments.find((y) => y.id === x.id);
      if (a) fn(a);
    });
  const List = ({ title, items }: { title: string; items: string[] }) =>
    items.length ? (
      <div className="space-y-1.5">
        <h3 className="text-lg">{title}</h3>
        <ul className="list-disc space-y-1 pl-5">
          {items.map((i, k) => (
            <li key={k}>{i}</li>
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <div className="flex flex-col gap-5">
      <Button variant="ghost" className="self-start text-primary" onClick={onBack}>
        <ArrowLeft aria-hidden />
        All school activities
      </Button>
      <section className="card-soft flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {typeLabel(x.type)}
          </p>
          {x.dueDate && (
            <span className="rounded-full bg-peach px-2.5 py-0.5 text-xs font-semibold text-peach-ink">
              Due {formatDate(x.dueDate)}
            </span>
          )}
        </div>
        <h2 className="text-2xl">{x.title}</h2>
        {x.source === "ai" && (
          <p className="text-sm text-muted-foreground">
            Plan drafted by AI from the school's note. Check it against the original.
          </p>
        )}
        <div className="space-y-1.5">
          <h3 className="text-lg">1. What the school expects</h3>
          <p>{x.schoolExpects || "See the school's note."}</p>
          {x.note && (
            <details>
              <summary className="cursor-pointer text-sm text-muted-foreground">
                Original note
              </summary>
              <p className="whitespace-pre-wrap text-sm">{x.note}</p>
            </details>
          )}
        </div>
        <List
          title="2. What you need to prepare"
          items={[...x.parentPrep, ...x.materials.map((m) => "Material: " + m)]}
        />
        <List title={`3. What ${child.nickname} can do on their own`} items={x.childCan} />
        <List title="4. Where your help fits" items={x.parentHelp} />
        <div className="space-y-1.5">
          <h3 className="text-lg">5. Explain it to your child</h3>
          <q className="block rounded-[4px_16px_16px_16px] bg-lavender px-4 py-2.5 font-medium text-lavender-ink [quotes:none]">
            {x.childExplanation}
          </q>
        </div>
        <List title="Steps" items={x.steps} />
        <List title="Ideas" items={x.ideas} />
        <Notice kind="calm" icon={Heart}>
          Let your child lead and make choices, even if the result looks less polished. Teachers
          want to see the child's own work.
        </Notice>
      </section>
      <Card>
        <h3 className="text-xl">6. Checklist</h3>
        <div className="flex flex-col">
          {x.checklist.map((c, i) => (
            <label key={i} className="flex min-h-11 items-start gap-3 py-1.5">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 accent-[var(--color-primary)]"
                checked={c.done}
                onChange={(e) =>
                  edit((a) => {
                    a.checklist[i]!.done = e.target.checked;
                  })
                }
              />
              <span className={c.done ? "text-muted-foreground line-through" : ""}>{c.text}</span>
            </label>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const t = step.trim().slice(0, 140);
            if (t) {
              edit((a) => {
                a.checklist.push({ text: t, done: false });
              });
              setStep("");
            }
          }}
        >
          <input
            className="field"
            maxLength={140}
            placeholder="Add a step"
            aria-label="Add a step"
            value={step}
            onChange={(e) => setStep(e.target.value)}
          />
          <Button type="submit" variant="outline">
            Add
          </Button>
        </form>
      </Card>
      <div className="flex flex-wrap gap-2">
        <Button
          variant={x.done ? "outline" : "default"}
          onClick={() => {
            edit((a) => {
              a.done = !a.done;
            });
            toast(x.done ? "Marked as not done" : "Marked finished. Well done, team!");
          }}
        >
          <Check aria-hidden />
          {x.done ? "Mark as not done" : "Mark as finished"}
        </Button>
        <Button
          variant="destructive"
          onClick={() => {
            school.update((s) => {
              s.assignments = s.assignments.filter((a) => a.id !== x.id);
            });
            toast("Deleted");
            onBack();
          }}
        >
          <Trash2 aria-hidden />
          Delete
        </Button>
      </div>
    </div>
  );
}

// Sheets follow the child's age and interests; the parent can pick a different level.
function PracticeSheets() {
  const { child, months } = useFamily();
  const [sheet, setSheet] = useState<{ kind: SheetKind; seed: string } | null>(null);
  const [level, setLevel] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const auto = practiceLevelFor(months);
  const cur = level ?? auto;
  const opts = { months, interests: child.interests, level: cur };
  const themed = child.interests.filter((x) => PRACTICE_THEMES.includes(x) && x !== "numbers");
  // Retry a few seeds so "Make a new one" never shows the same sheet again.
  const make = (kind: SheetKind, lvl = cur) => {
    const prev = sheet ? practiceSheet(sheet.kind, sheet.seed, child.nickname, opts) : null;
    let seed = uid();
    for (let i = 0; i < 8; i++) {
      if (practiceSheet(kind, seed, child.nickname, { ...opts, level: lvl }) !== prev) break;
      seed = uid();
    }
    setSheet({ kind, seed });
  };
  async function save() {
    if (!sheet) return;
    setSaving(true);
    try {
      const png = await practicePng(sheet.kind, sheet.seed, child.nickname, opts);
      const name = {
        count: "counting",
        trace: "tracing",
        pattern: "patterns",
        colour: "colouring",
      }[sheet.kind];
      const r = await saveFile(png, `littlesteps-${name}-sheet.png`);
      if (r !== "cancelled")
        toast.success("Saved as an A4 picture. Open it from Photos or Downloads to print.");
    } catch {
      toast.error("Couldn't make the picture. Take a screenshot instead.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h3 className="text-xl">Optional practice sheets</h3>
        <p className="text-sm text-muted-foreground">
          Simple printable A4 pages. Short and playful works best; stop while it's still fun.
        </p>
      </div>
      <p className="text-sm">
        Made for {child.nickname}: {ageLabel(months)}.
        {themed.length
          ? ` Pictures follow what ${child.nickname} likes: ${themed.join(", ")}.`
          : " Add interests in Profile to get themed pictures."}
      </p>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Level
        </span>
        <div className="flex flex-wrap gap-2">
          {PRACTICE_LEVELS.map((l) => (
            <button
              key={l.id}
              className="chip"
              aria-pressed={cur === l.id}
              data-testid={`sheet-level-${l.id}`}
              onClick={() => {
                setLevel(l.id);
                if (sheet) make(sheet.kind, l.id);
              }}
            >
              {l.name}
              {l.id === auto ? " (for age)" : ""}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{PRACTICE_LEVELS[cur - 1]!.hint}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["count", "Count and write"],
            ["trace", "Trace lines"],
            ["pattern", "What comes next?"],
            ["colour", "Colouring"],
          ] as const
        ).map(([k, l]) => (
          <Button key={k} variant="outline" size="sm" onClick={() => make(k)}>
            {l}
          </Button>
        ))}
      </div>
      {sheet && (
        <div className="flex flex-col gap-3">
          <div
            className="max-w-[260px] overflow-hidden rounded-xl border bg-white"
            data-testid="sheet-preview"
            dangerouslySetInnerHTML={{
              __html: practiceSheet(sheet.kind, sheet.seed, child.nickname, opts).replace(
                "<svg ",
                '<svg style="display:block;width:100%;height:auto" ',
              ),
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={save} disabled={saving}>
              <Download aria-hidden />
              {saving ? "Preparing…" : "Save as picture"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => make(sheet.kind)}>
              Make a new one
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
