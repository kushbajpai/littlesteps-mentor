// The full activity view (shared by Today, Explore and plans), the "How did it go?" form,
// and the activity sheet with step-by-step mode, opened from anywhere through useActivitySheet().
import { createContext, useContext, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Clock,
  Languages,
  Play,
  Sprout,
  Sun,
  User,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { activityById, type Activity } from "@/content";
import { adaptForAge, todayKey } from "@/lib/engine";
import { translatePhrases } from "@/lib/ai.functions";
import { useDoc } from "@/lib/docs";
import { useFamily, useRecordCompletion, type CompletionInput } from "@/lib/family";
import { CatPill, DIFF_LABEL, Notice, Pill } from "./bits";

type Version = "easier" | "standard" | "harder";

export function ActivityBody({ a, months }: { a: Activity; months: number | null }) {
  const adapt = adaptForAge(a, months);
  const [tab, setTab] = useState<Version>(adapt.level);
  const { child } = useFamily();
  const lang = child.language && child.language !== "English" ? child.language : null;
  const [translated, setTranslated] = useState<string[] | null>(null);
  const [translating, setTranslating] = useState(false);

  async function translate() {
    if (!lang) return;
    setTranslating(true);
    try {
      const r = await translatePhrases({ data: { phrases: a.say, language: lang } });
      if (r.ok) setTranslated(r.data);
      else
        toast.error(
          r.code === "daily_limit"
            ? "You've reached today's limit for AI help. It resets tomorrow."
            : "Translation isn't available right now.",
        );
    } catch {
      toast.error("Translation isn't available right now.");
    } finally {
      setTranslating(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-4 w-4" aria-hidden />
          {a.duration} min
        </span>
        <span className="inline-flex items-center gap-1">
          <Sprout className="h-4 w-4" aria-hidden />
          {DIFF_LABEL[a.difficulty]}
        </span>
        <span className="inline-flex items-center gap-1">
          <User className="h-4 w-4" aria-hidden />
          Ages {Math.floor(a.ageMin / 12)}–{Math.floor(a.ageMax / 12)}
        </span>
      </div>
      <p>
        <strong>Goal:</strong> {a.objective}
      </p>
      <div className="rounded-2xl bg-secondary px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Why it matters
        </p>
        <p>{a.why}</p>
      </div>
      {adapt.note && (
        <Notice kind="calm" icon={Sprout}>
          {adapt.note}
        </Notice>
      )}
      <div className="space-y-2">
        <h3 className="text-lg">You'll need</h3>
        <ul className="list-disc space-y-1 pl-5">
          {a.materials.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </div>
      <div className="space-y-2">
        <h3 className="text-lg">Steps</h3>
        <ol className="space-y-2.5">
          {a.steps.map((s, i) => (
            <li key={i} className="grid grid-cols-[1.9rem_1fr] items-start gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-blue text-sm font-bold text-blue-ink">
                {i + 1}
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="space-y-2">
        <h3 className="text-lg">What you can say</h3>
        <div className="flex flex-col gap-2">
          {(translated ?? a.say).map((s, i) => (
            <q
              key={i}
              className="block rounded-[4px_16px_16px_16px] bg-lavender px-4 py-2.5 font-medium text-lavender-ink [quotes:none]"
            >
              {s}
            </q>
          ))}
        </div>
        {lang && !translated && (
          <Button
            variant="ghost"
            size="sm"
            className="self-start text-primary"
            onClick={translate}
            disabled={translating}
          >
            <Languages aria-hidden />
            {translating ? "Translating…" : `Say it in ${lang}`}
          </Button>
        )}
      </div>
      <div className="space-y-2">
        <h3 className="text-lg">Make it fit your child</h3>
        <div role="tablist" className="flex gap-1 rounded-xl bg-secondary p-1">
          {(["easier", "standard", "harder"] as const).map((k) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${tab === k ? "bg-card text-foreground shadow" : "text-muted-foreground"}`}
            >
              {{ easier: "Easier", standard: "As written", harder: "Challenge" }[k]}
            </button>
          ))}
        </div>
        <p data-testid="version-text">
          {tab === "easier"
            ? a.easier
            : tab === "harder"
              ? a.harder
              : "Follow the steps above. Switch tabs for a gentler or more challenging version."}
        </p>
        <p className="text-sm text-muted-foreground">
          <strong>Adapting:</strong> {a.adapt}
        </p>
      </div>
      <div className="space-y-2">
        <h3 className="text-lg">Skills practised</h3>
        <p>{a.learn}</p>
        <div className="flex flex-wrap gap-1.5">
          {a.tags.slice(0, 5).map((t) => (
            <Pill key={t}>{t.replace(/-/g, " ")}</Pill>
          ))}
        </div>
      </div>
      {a.safety && (
        <Notice kind="safety" title="Safety">
          {a.safety}
        </Notice>
      )}
      {a.culture.length > 0 && (
        <p className="text-sm text-muted-foreground">Works well for: {a.culture.join(", ")}</p>
      )}
      <p className="text-sm text-muted-foreground">
        <strong>Reflect:</strong> {a.reflection}
        {a.followUp && (
          <>
            <br />
            <strong>Next time:</strong> {a.followUp}
          </>
        )}
      </p>
    </div>
  );
}

const ENGAGEMENT = [
  ["loved", "Loved it"],
  ["ok", "It was okay"],
  ["not-today", "Not today"],
] as const;
const FIT = [
  ["easy", "Too easy"],
  ["right", "About right"],
  ["hard", "Too hard"],
] as const;

export function CompleteForm({
  a,
  onSave,
  onCancel,
}: {
  a: Activity;
  onSave: (v: CompletionInput) => void;
  onCancel: () => void;
}) {
  const [v, setV] = useState<CompletionInput>({ engagement: null, fit: null, reflection: "" });
  return (
    <form
      className="flex flex-col gap-3 rounded-[var(--radius)] bg-secondary p-4"
      data-testid="complete-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(v);
      }}
    >
      <h3 className="text-lg">How did it go?</h3>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Your child's interest
      </p>
      <div className="flex flex-wrap gap-2">
        {ENGAGEMENT.map(([k, l]) => (
          <button
            key={k}
            type="button"
            className="chip"
            aria-pressed={v.engagement === k}
            onClick={() => setV({ ...v, engagement: v.engagement === k ? null : k })}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Level</p>
      <div className="flex flex-wrap gap-2">
        {FIT.map(([k, l]) => (
          <button
            key={k}
            type="button"
            className="chip"
            aria-pressed={v.fit === k}
            onClick={() => setV({ ...v, fit: v.fit === k ? null : k })}
          >
            {l}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1.5 font-semibold">
        A quick note (optional)
        <span className="text-sm font-normal text-muted-foreground">{a.reflection}</span>
        <textarea
          className="field min-h-20 font-normal"
          maxLength={600}
          value={v.reflection}
          onChange={(e) => setV({ ...v, reflection: e.target.value })}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">
          <Check aria-hidden />
          Save
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function SaveToggle({ id }: { id: string }) {
  const journal = useDoc("journal");
  const saved = journal.value.saved.includes(id);
  return (
    <Button
      variant="ghost"
      className="text-primary"
      onClick={() => {
        journal.update((j) => {
          j.saved = j.saved.includes(id) ? j.saved.filter((x) => x !== id) : [...j.saved, id];
        });
        toast(saved ? "Removed from saved" : "Saved to Explore");
      }}
    >
      {saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
      {saved ? "Saved" : "Save"}
    </Button>
  );
}

export function ActivityCard({ a, onOpen }: { a: Activity; onOpen: (id: string) => void }) {
  return (
    <button
      onClick={() => onOpen(a.id)}
      data-testid="act-card"
      className="card-soft flex min-w-0 flex-col gap-2 p-4 text-left transition-colors hover:border-muted-foreground"
    >
      <div className="flex flex-wrap gap-1.5">
        <CatPill id={a.category} />
        <Pill>{a.duration} min</Pill>
      </div>
      <h3 className="text-lg">{a.title}</h3>
      <p className="text-sm text-muted-foreground">{a.objective}</p>
    </button>
  );
}

// ---------- Activity sheet (detail + step-by-step) ----------
type SheetState = {
  id: string;
  mode: "detail" | "focus" | "complete";
  step: number;
  planDay?: number;
} | null;
type SheetCtx = {
  open: (id: string, opts?: { focus?: boolean; planDay?: number }) => void;
  close: () => void;
};
const Ctx = createContext<SheetCtx>({ open: () => {}, close: () => {} });
export const useActivitySheet = () => useContext(Ctx);

export function ActivitySheetProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SheetState>(null);
  const open: SheetCtx["open"] = (id, opts) =>
    setState({
      id,
      mode: opts?.focus ? "focus" : "detail",
      step: 0,
      ...(opts?.planDay != null ? { planDay: opts.planDay } : {}),
    });
  const close = () => setState(null);
  return (
    <Ctx.Provider value={{ open, close }}>
      {children}
      <Sheet
        open={!!state}
        onOpenChange={(o) => {
          if (!o) close();
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl px-4 pb-8 pt-5 desk:bottom-6 desk:rounded-3xl"
        >
          {state && <SheetBody state={state} setState={setState} close={close} />}
        </SheetContent>
      </Sheet>
    </Ctx.Provider>
  );
}

function SheetBody({
  state,
  setState,
  close,
}: {
  state: NonNullable<SheetState>;
  setState: (s: SheetState) => void;
  close: () => void;
}) {
  const a = activityById(state.id);
  const { months } = useFamily();
  const record = useRecordCompletion();
  const journal = useDoc("journal");
  const navigate = useNavigate();
  if (!a) return null;

  if (state.mode === "focus") {
    const i = state.step,
      last = i >= a.steps.length - 1;
    return (
      <div className="flex flex-col gap-4" data-testid="focus-mode">
        <SheetHeader className="p-0 text-left">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Step {i + 1} of {a.steps.length}
          </p>
          <SheetTitle className="font-display text-2xl">{a.title}</SheetTitle>
          <SheetDescription className="sr-only">Step-by-step mode</SheetDescription>
        </SheetHeader>
        <div className="flex gap-1.5">
          {a.steps.map((_, k) => (
            <span
              key={k}
              className={`h-1.5 flex-1 rounded-full ${k <= i ? "bg-primary" : "bg-border"}`}
            />
          ))}
        </div>
        <p className="text-xl leading-relaxed">{a.steps[i]}</p>
        <div className="flex flex-col gap-2">
          {a.say.slice(0, 2).map((s) => (
            <q
              key={s}
              className="block rounded-[4px_16px_16px_16px] bg-lavender px-4 py-2.5 text-lavender-ink [quotes:none]"
            >
              {s}
            </q>
          ))}
        </div>
        {a.safety && i === 0 && (
          <Notice kind="safety" title="Safety">
            {a.safety}
          </Notice>
        )}
        <div className="flex justify-between gap-2">
          <Button
            variant="outline"
            disabled={i === 0}
            onClick={() => setState({ ...state, step: i - 1 })}
          >
            <ArrowLeft aria-hidden />
            Back
          </Button>
          {last ? (
            <Button onClick={() => setState({ ...state, mode: "complete" })}>
              <Check aria-hidden />
              We did it
            </Button>
          ) : (
            <Button onClick={() => setState({ ...state, step: i + 1 })}>
              Next
              <ArrowRight aria-hidden />
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4" data-testid="activity-sheet">
      <SheetHeader className="p-0 text-left">
        <CatPill id={a.category} />
        <SheetTitle className="font-display text-2xl">{a.title}</SheetTitle>
        <SheetDescription className="sr-only">{a.objective}</SheetDescription>
      </SheetHeader>
      <ActivityBody a={a} months={months} />
      {state.mode === "complete" ? (
        <CompleteForm
          a={a}
          onCancel={() => setState({ ...state, mode: "detail" })}
          onSave={(v) => {
            record(a.id, v, state.planDay);
            close();
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setState({ ...state, mode: "focus", step: 0 })}>
            <Play aria-hidden />
            Start
          </Button>
          <Button variant="outline" onClick={() => setState({ ...state, mode: "complete" })}>
            <Check aria-hidden />
            Mark done
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              journal.update((j) => {
                j.daily[todayKey()] = a.id;
              });
              close();
              navigate({ to: "/today" });
              toast("Set as today's activity");
            }}
          >
            <Sun aria-hidden />
            Make it today's tip
          </Button>
          <SaveToggle id={a.id} />
        </div>
      )}
    </div>
  );
}
