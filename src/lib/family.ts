// Glue between the child profile, the parent's documents and the engine.
import { useSuspenseQuery, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";
import { ACTIVITIES } from "@/content";
import { childQuery, type Child } from "@/lib/child";
import { replaceDocs, useDoc, defaultDoc } from "@/lib/docs";
import {
  addDays,
  adjustPlan,
  ageInMonths,
  assignmentTemplate,
  buildPlan,
  currentPlanDay,
  todayKey,
  uid,
  type Engagement,
  type EngineProfile,
  type Fit,
} from "@/lib/engine";

export function toEngineProfile(child: Child): EngineProfile {
  return {
    child: {
      dob: child.dob,
      ageMonths: child.age_months,
      ageRecorded: child.age_recorded,
      interests: child.interests,
      duration: child.daily_minutes,
    },
    goals: child.goals,
  };
}

export function useFamily() {
  const { data } = useSuspenseQuery(childQuery);
  const child = data!;
  const profile = toEngineProfile(child);
  const months = ageInMonths(profile.child);
  return { child, profile, months };
}

export type CompletionInput = {
  engagement: Engagement | null;
  fit: Fit | null;
  reflection: string;
};

// Records a finished activity. `planDay` marks that day of the active plan done; otherwise a
// matching current plan day is completed too, and the plan adapts to the "too easy/hard" note.
export function useRecordCompletion() {
  const { profile } = useFamily();
  const journal = useDoc("journal");
  const plans = useDoc("plans");
  return useCallback(
    (activityId: string, input: CompletionInput, planDay?: number) => {
      const entry = {
        id: uid(),
        activityId,
        date: todayKey(),
        at: new Date().toISOString(),
        engagement: input.engagement,
        fit: input.fit,
        reflection: input.reflection.trim().slice(0, 600),
      };
      journal.update((j) => {
        j.completions.push(entry);
      });
      const plan = plans.value.active;
      if (plan) {
        const day =
          planDay != null
            ? plan.days.find((d) => d.day === planDay)
            : !plan.paused
              ? currentPlanDay(plan)
              : null;
        if (day && (planDay != null || day.activityId === activityId)) {
          plans.update((p) => {
            if (!p.active) return;
            const d = p.active.days.find((x) => x.day === day.day);
            if (!d) return;
            d.status = "done";
            d.activityId = activityId;
            d.fit = entry.fit;
            if (entry.fit) p.active = adjustPlan(p.active, ACTIVITIES, profile, d.day, entry.fit);
          });
        }
      }
      toast.success(
        entry.engagement === "not-today"
          ? "Saved. Some days are like that, and that's okay."
          : "Saved. Lovely time together.",
      );
    },
    [journal, plans, profile],
  );
}

// Example data for "Look around with a sample family", clearly marked in the app.
export async function seedSampleDocs(qc: QueryClient, child: Child) {
  const tk = todayKey();
  const journal = defaultDoc("journal");
  const pick = [
    "lang-picture-walk",
    "phy-animal-walks",
    "emo-feelings-mirror",
    "cre-art-tray",
    "mind-flower-candle",
    "rw-shape-hunt",
  ];
  journal.completions = pick.map((id, i) => ({
    id: uid(),
    activityId: id,
    date: addDays(tk, -(i + 1) * 2),
    engagement: i % 3 === 2 ? "ok" : "loved",
    fit: "right",
    reflection:
      i === 0
        ? "She guessed the ending before we read it!"
        : i === 4
          ? "Used candle breathing when her tower fell."
          : "",
  }));
  const habits = defaultDoc("habits");
  for (let i = 1; i <= 5; i++)
    habits.logs[addDays(tk, -i)] = i % 2 ? ["brush", "handwash", "bedtime"] : ["brush", "water"];
  const t = assignmentTemplate("show-and-tell", "My favourite toy");
  const school = defaultDoc("school");
  school.assignments = [
    {
      id: uid(),
      title: "Show-and-tell: my favourite toy",
      subject: "Speaking",
      type: "show-and-tell",
      dueDate: addDays(tk, 2),
      note: "Children may bring one favourite toy and speak about it for one minute.",
      schoolExpects: "Bring one toy and say a few sentences about it.",
      ...t,
      steps: [],
      ideas: ["Pick a toy with a story", "Practise for teddies first"],
      done: false,
      source: "template",
      createdAt: new Date().toISOString(),
    },
  ];
  const plans = defaultDoc("plans");
  const plan = buildPlan(ACTIVITIES, "bedtime", toEngineProfile(child), 7, addDays(tk, -2));
  plan.days[0]!.status = "done";
  plan.days[0]!.fit = "right";
  plan.days[1]!.status = "done";
  plan.days[1]!.fit = "easy";
  plans.active = plan;
  await replaceDocs(qc, { journal, habits, school, plans, coach: defaultDoc("coach") });
}
