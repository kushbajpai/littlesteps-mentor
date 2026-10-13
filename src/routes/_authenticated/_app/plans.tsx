import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Pause, Play, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useActivitySheet } from "@/components/ls/activity";
import { Card, DIFF_LABEL, Pill, Ring } from "@/components/ls/bits";
import { ACTIVITIES, FALLBACK_ACTIVITY, PLAN_GOALS, activityById, categoryById } from "@/content";
import { useDoc } from "@/lib/docs";
import { useFamily } from "@/lib/family";
import {
  buildPlan,
  currentPlanDay,
  formatDate,
  resumePlan,
  todayKey,
  type Plan,
} from "@/lib/engine";

export const Route = createFileRoute("/_authenticated/_app/plans")({
  head: () => ({
    meta: [
      { title: "Learning Plans · LittleSteps" },
      { name: "description", content: "Gentle 7- and 30-day plans around one goal." },
    ],
  }),
  component: Plans,
});

const FIT_LABEL = { easy: "Easy", right: "Right", hard: "Hard" } as const;

function Plans() {
  const { profile } = useFamily();
  const plans = useDoc("plans");
  const sheet = useActivitySheet();
  const [review, setReview] = useState("");
  const pl = plans.value;
  const plan = pl.active;
  const tk = todayKey();

  const start = (goalId: string, length: number) => {
    plans.update((p) => {
      if (p.active) p.history.push(p.active);
      p.active = buildPlan(ACTIVITIES, goalId, profile, length, tk);
    });
    toast.success("Plan started. One small step a day.");
  };
  const end = () =>
    plans.update((p) => {
      if (p.active) p.history.push(p.active);
      p.active = null;
    });

  if (!plan) {
    return (
      <div className="flex flex-col gap-5">
        <section>
          <h1 className="text-3xl">Learning Plans</h1>
          <p className="mt-1 text-muted-foreground">
            Choose one goal. Each day brings one small action. The plan adjusts to how your child
            responds.
          </p>
        </section>
        <div className="grid gap-3 sm:grid-cols-2">
          {PLAN_GOALS.map((g) => (
            <Card key={g.id} className="flex flex-col gap-2">
              <h3 className="text-lg">{g.name}</h3>
              <p className="text-sm text-muted-foreground">
                {g.categories.map((c) => categoryById(c).short).join(" · ")}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => start(g.id, 7)} data-testid={`plan-${g.id}-7`}>
                  7-day plan
                </Button>
                <Button size="sm" variant="outline" onClick={() => start(g.id, 30)}>
                  30 days
                </Button>
              </div>
            </Card>
          ))}
        </div>
        <History list={pl.history} />
      </div>
    );
  }

  const cur = plan.paused ? null : currentPlanDay(plan, tk);
  const done = plan.days.filter((d) => d.status === "done").length;
  const skipped = plan.days.filter((d) => d.status === "skipped").length;
  const finished = !plan.days.some((d) => d.status === "pending");
  const reviewDay = plan.days.find(
    (d) => d.review && d.status !== "pending" && !plan.reviews[d.day],
  );
  const a = cur ? (activityById(cur.activityId) ?? FALLBACK_ACTIVITY) : null;
  const alt = cur?.altId ? activityById(cur.altId) : undefined;

  return (
    <div className="flex flex-col gap-5">
      <section>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Learning plan
        </span>
        <h1 className="text-3xl">{plan.goalName}</h1>
      </section>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center gap-4">
          <Ring done={done} total={plan.length} label={`${done} of ${plan.length} days done`} />
          <div>
            <p>
              <b>
                {done} of {plan.length}
              </b>{" "}
              days done{skipped ? `, ${skipped} skipped` : ""}.
            </p>
            <p className="text-sm text-muted-foreground">
              {plan.paused
                ? "Paused. Your history is kept."
                : finished
                  ? "Plan complete. Well done for showing up."
                  : "Skipping a day is fine. The plan waits for you."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {plan.paused ? (
            <Button
              size="sm"
              onClick={() =>
                plans.update((p) => {
                  if (p.active) p.active = resumePlan(p.active, tk);
                })
              }
            >
              <Play aria-hidden />
              Resume from today
            </Button>
          ) : (
            !finished && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  plans.update((p) => {
                    if (p.active) p.active.paused = true;
                  })
                }
              >
                <Pause aria-hidden />
                Pause
              </Button>
            )
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (confirm("Restart this plan from today? The current one moves to past plans."))
                start(plan.goalId, plan.length);
            }}
          >
            <RefreshCw aria-hidden />
            Restart
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              if (finished || confirm("End this plan? It will be kept in past plans.")) end();
            }}
          >
            {finished ? "Choose a new goal" : "End plan"}
          </Button>
        </div>
      </Card>

      {reviewDay && (
        <form
          className="card-soft flex flex-col gap-2 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            const t = review.trim().slice(0, 800);
            if (!t) return;
            plans.update((p) => {
              if (p.active) p.active.reviews[reviewDay.day] = t;
            });
            setReview("");
            toast.success("Review saved");
          }}
        >
          <h3 className="text-lg">Week {Math.ceil(reviewDay.day / 7)} review</h3>
          <label htmlFor="plan-review" className="text-sm text-muted-foreground">
            What changed this week? What will you keep doing?
          </label>
          <textarea
            id="plan-review"
            className="field min-h-24"
            maxLength={800}
            value={review}
            onChange={(e) => setReview(e.target.value)}
          />
          <Button type="submit" size="sm" variant="outline" className="self-start">
            Save review
          </Button>
        </form>
      )}

      {cur && a && (
        <Card className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Day {cur.day}
              {cur.date > tk ? ` · planned for ${formatDate(cur.date)}` : ""}
            </span>
            <Pill>
              {a.duration} min · {DIFF_LABEL[a.difficulty]}
            </Pill>
          </div>
          <h2 className="text-2xl">{a.title}</h2>
          {cur.revisit && (
            <p className="text-sm text-muted-foreground">
              A deliberate repeat: practising again builds the skill.
            </p>
          )}
          {cur.adjusted && (
            <p className="text-sm text-muted-foreground">
              Adjusted ({cur.adjusted}) based on your last feedback.
            </p>
          )}
          {cur.version && (
            <p className="text-sm text-muted-foreground">
              Based on your last note, try the{" "}
              <b>{cur.version === "easier" ? "easier" : "challenge"}</b> version:{" "}
              {cur.version === "easier" ? a.easier : a.harder}
            </p>
          )}
          <p>{a.objective}</p>
          <p className="text-sm text-muted-foreground">You'll need: {a.materials.join(", ")}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => sheet.open(a.id, { planDay: cur.day })} data-testid="plan-open">
              Open steps
            </Button>
            <Button
              variant="outline"
              onClick={() => sheet.open(a.id, { planDay: cur.day, focus: true })}
            >
              <Play aria-hidden />
              Start
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                plans.update((p) => {
                  const d = p.active?.days.find((x) => x.day === cur.day);
                  if (d) d.status = "skipped";
                })
              }
            >
              Skip today
            </Button>
            {alt && (
              <Button
                variant="ghost"
                onClick={() =>
                  plans.update((p) => {
                    const d = p.active?.days.find((x) => x.day === cur.day);
                    if (d && d.altId) {
                      const was = d.activityId;
                      d.activityId = d.altId;
                      d.altId = was;
                      delete d.version;
                      delete d.adjusted;
                    }
                  })
                }
              >
                Try “{alt.title}” instead
              </Button>
            )}
          </div>
        </Card>
      )}

      <Card>
        <h3 className="mb-2 text-lg">All days</h3>
        <ol className="flex flex-col gap-1">
          {plan.days.map((d) => {
            const x = activityById(d.activityId) ?? FALLBACK_ACTIVITY;
            return (
              <li
                key={d.day}
                className={`grid grid-cols-[2rem_1fr_auto] items-center gap-2 rounded-xl px-2 py-1.5 ${cur?.day === d.day ? "bg-blue" : ""}`}
              >
                <span className="text-sm font-bold text-muted-foreground">{d.day}</span>
                <button
                  className="min-h-9 truncate text-left text-primary"
                  onClick={() => sheet.open(x.id)}
                >
                  {x.title}
                </button>
                <Pill
                  tone={d.status === "done" ? "mint" : d.status === "pending" ? "blue" : undefined}
                >
                  {d.status === "done"
                    ? d.fit
                      ? FIT_LABEL[d.fit]
                      : "Done"
                    : d.status === "skipped"
                      ? "Skipped"
                      : formatDate(d.date)}
                </Pill>
              </li>
            );
          })}
        </ol>
      </Card>

      {Object.keys(plan.reviews).length > 0 && (
        <Card>
          <h3 className="mb-2 text-lg">Your reviews</h3>
          {Object.entries(plan.reviews).map(([k, v]) => (
            <p key={k}>
              <b>Week {Math.ceil(Number(k) / 7)}:</b> {v}
            </p>
          ))}
        </Card>
      )}
      <History list={pl.history} />
    </div>
  );
}

function History({ list }: { list: Plan[] }) {
  if (!list.length) return null;
  return (
    <details className="card-soft p-5" id="plan-history">
      <summary className="cursor-pointer font-semibold">Past plans ({list.length})</summary>
      <div className="mt-3 flex flex-col gap-1">
        {list
          .slice()
          .reverse()
          .map((p) => (
            <p key={p.id}>
              {p.goalName} · {p.days.filter((d) => d.status === "done").length}/{p.length} days ·
              started {formatDate(p.start)}
            </p>
          ))}
      </div>
    </details>
  );
}
