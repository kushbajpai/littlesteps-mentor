import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Sparkles, HeartHandshake, School } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { BrandMark, HeroIllustration } from "@/components/brand";
import { BasicsFields, GoalFields, InterestFields, NotesFields } from "@/components/child-fields";
import { seedSampleDocs } from "@/lib/family";
import {
  childQuery,
  createChild,
  createSampleChild,
  draftError,
  draftToInput,
  emptyDraft,
  type ChildDraft,
} from "@/lib/child";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { title: "Welcome · LittleSteps" },
      { name: "description", content: "Set up LittleSteps for your child." },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const child = await context.queryClient.ensureQueryData(childQuery);
    if (child) throw redirect({ to: "/today" });
  },
  component: Onboarding,
});

const STEPS = [
  { title: "Tell us about your child", Comp: BasicsFields },
  { title: "Interests & daily time", Comp: InterestFields },
  { title: "What matters to you", Comp: GoalFields },
  { title: "Anything else we should know?", Comp: NotesFields },
];

function Onboarding() {
  const [step, setStep] = useState(-1);
  const [draft, setDraft] = useState<ChildDraft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const set = (p: Partial<ChildDraft>) => setDraft((d) => ({ ...d, ...p }));

  async function finish(sample = false) {
    setBusy(true);
    try {
      const child = sample ? await createSampleChild() : await createChild(draftToInput(draft));
      qc.setQueryData(childQuery.queryKey, child);
      if (sample) await seedSampleDocs(qc, child);
      navigate({ to: "/today", replace: true });
    } catch {
      toast.error("Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  function next() {
    if (step === 0) {
      const err = draftError(draft);
      if (err) {
        toast.error(err);
        return;
      }
    }
    if (step === STEPS.length - 1) {
      void finish();
      return;
    }
    setStep(step + 1);
  }

  if (step < 0) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col px-5 py-8">
        <BrandMark />
        <HeroIllustration className="mx-auto my-6 w-full max-w-xs" />
        <h1 className="text-3xl">Your Parenting Mentor</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Small daily actions. Strong foundations for life.
        </p>
        <ul className="my-6 space-y-3">
          {[
            { icon: Sparkles, text: "One small activity a day", tone: "bg-mint text-mint-ink" },
            {
              icon: HeartHandshake,
              text: "A calm coach for tricky moments",
              tone: "bg-lavender text-lavender-ink",
            },
            { icon: School, text: "School made simpler", tone: "bg-peach text-peach-ink" },
          ].map(({ icon: I, text, tone }) => (
            <li key={text} className="flex items-center gap-3">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tone}`}>
                <I className="h-5 w-5" aria-hidden />
              </span>
              <span className="font-medium">{text}</span>
            </li>
          ))}
        </ul>
        <div className="mt-auto grid gap-3">
          <Button size="lg" onClick={() => setStep(0)}>
            Set up for my child
          </Button>
          <Button size="lg" variant="outline" disabled={busy} onClick={() => finish(true)}>
            Look around with a sample family
          </Button>
        </div>
      </main>
    );
  }

  const { title, Comp } = STEPS[step]!;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col px-5 py-6">
      <div className="mb-6 flex items-center gap-3">
        <Button variant="ghost" size="icon" aria-label="Back" onClick={() => setStep(step - 1)}>
          <ArrowLeft />
        </Button>
        <Progress
          value={((step + 1) / STEPS.length) * 100}
          className="h-2 flex-1"
          aria-label={`Step ${step + 1} of ${STEPS.length}`}
        />
        <span className="text-sm text-muted-foreground">
          {step + 1}/{STEPS.length}
        </span>
      </div>
      <h1 className="mb-6 text-2xl">{title}</h1>
      <form
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        <Comp draft={draft} set={set} />
        <div className="mt-8 grid gap-3 pt-4">
          <Button size="lg" type="submit" disabled={busy}>
            {step === STEPS.length - 1 ? "Finish" : "Continue"}
          </Button>
        </div>
      </form>
    </main>
  );
}
