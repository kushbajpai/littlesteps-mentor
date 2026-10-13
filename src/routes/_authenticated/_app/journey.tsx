import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Info, Sprout, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useActivitySheet } from "@/components/ls/activity";
import { Bars, Card, Empty, Notice, Pill } from "@/components/ls/bits";
import { ACTIVITIES, CATEGORIES, activityById } from "@/content";
import { GOALS } from "@/lib/child";
import { useDoc } from "@/lib/docs";
import { useFamily } from "@/lib/family";
import { formatDate, parseKey, summarizeProgress, todayKey, uid, weekKeys } from "@/lib/engine";

export const Route = createFileRoute("/_authenticated/_app/journey")({
  head: () => ({
    meta: [
      { title: "Growth Journey · LittleSteps" },
      { name: "description", content: "A private record of what you've explored together." },
    ],
  }),
  component: Journey,
});

const ENGAGEMENT = { loved: "Loved it", ok: "Okay", "not-today": "Not today" } as const;

function Journey() {
  const { child } = useFamily();
  const journal = useDoc("journal");
  const habits = useDoc("habits");
  const plans = useDoc("plans");
  const sheet = useActivitySheet();
  const [weekly, setWeekly] = useState("");
  const [note, setNote] = useState("");
  const j = journal.value;
  const tk = todayKey();
  const sum = summarizeProgress(ACTIVITIES, j, habits.value, plans.value.active, tk);
  const max = Math.max(1, ...Object.values(sum.byCategory));

  const first = (parseKey(tk.slice(0, 8) + "01").getDay() + 6) % 7;
  const daysInMonth = new Date(Number(tk.slice(0, 4)), Number(tk.slice(5, 7)), 0).getDate();
  const doneDays = new Set(j.completions.map((c) => c.date));
  const recent = j.completions.slice(-12).reverse();
  const goals = child.goals.map((g) => GOALS.find((x) => x.id === g)?.label).filter(Boolean);

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h1 className="text-3xl">Growth Journey</h1>
        <p className="mt-1 text-muted-foreground">A record of what you've explored together.</p>
      </section>
      <Notice kind="info" icon={Info}>
        These numbers show what you've tried in the app. They aren't a measure of your child's
        development, intelligence or progress compared with anyone else.
      </Notice>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          [sum.total, "activities done"],
          [sum.thisWeek, "this week"],
          [`${sum.explored}/${CATEGORIES.length}`, "areas explored"],
          [sum.habitDaysThisWeek, "habit days this week"],
        ].map(([n, l]) => (
          <div key={String(l)} className="flex flex-col rounded-2xl bg-secondary p-3.5">
            <b className="font-display text-2xl">{n}</b>
            <span className="text-sm text-muted-foreground">{l}</span>
          </div>
        ))}
      </div>

      <Card>
        <h3 className="mb-3 text-lg">Areas you've explored</h3>
        <Bars
          rows={CATEGORIES.map((c) => ({
            label: c.short,
            value: sum.byCategory[c.id] ?? 0,
            max,
            display: String(sum.byCategory[c.id] ?? 0),
          }))}
        />
      </Card>

      {sum.favorites.length > 0 && (
        <Card>
          <h3 className="mb-2 text-lg">What {child.nickname} loved</h3>
          <div className="flex flex-wrap gap-1.5">
            {sum.favorites.map((t) => (
              <Pill key={t} tone="peach">
                {t.replace(/-/g, " ")}
              </Pill>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <h3 className="mb-2 text-lg">Suggested next steps</h3>
        <ul className="flex flex-col gap-2">
          {sum.nextSteps.map((n) => (
            <li key={n.text} className="flex flex-wrap items-center justify-between gap-2">
              <span>{n.text}</span>
              {n.kind === "category" ? (
                <Button asChild size="sm" variant="ghost">
                  <Link to="/explore" search={{ cat: n.category }}>
                    Explore
                  </Link>
                </Button>
              ) : n.kind === "plan" ? (
                <Button asChild size="sm" variant="ghost">
                  <Link to="/plans">Plans</Link>
                </Button>
              ) : (
                <Button asChild size="sm" variant="ghost">
                  <Link to="/habits">Habits</Link>
                </Button>
              )}
            </li>
          ))}
          {goals.length > 0 && <li>Goals you're working on: {goals.join(", ")}</li>}
        </ul>
      </Card>

      <Card>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg">
            {parseKey(tk).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          </h3>
          <span className="text-sm text-muted-foreground">Days you played together</span>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-sm">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span key={i} className="text-xs font-semibold text-muted-foreground">
              {d}
            </span>
          ))}
          {Array.from({ length: first }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const k = tk.slice(0, 8) + String(i + 1).padStart(2, "0");
            return (
              <span
                key={k}
                className={`grid aspect-square place-items-center rounded-lg ${doneDays.has(k) ? "bg-mint font-bold text-mint-ink" : "bg-secondary/60"} ${k === tk ? "ring-2 ring-primary" : ""}`}
              >
                {i + 1}
              </span>
            );
          })}
        </div>
      </Card>

      <Card>
        <h3 className="mb-2 text-lg">Recent activities</h3>
        {recent.length ? (
          <div className="flex flex-col gap-3">
            {recent.map((c) => (
              <div key={c.id} className="flex flex-col gap-0.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    className="text-left font-semibold text-primary"
                    onClick={() => sheet.open(c.activityId)}
                  >
                    {activityById(c.activityId)?.title ?? "Activity"}
                  </button>
                  <span className="text-sm text-muted-foreground">
                    {formatDate(c.date)}
                    {c.engagement ? ` · ${ENGAGEMENT[c.engagement]}` : ""}
                  </span>
                </div>
                {c.reflection && <p className="text-sm text-muted-foreground">“{c.reflection}”</p>}
              </div>
            ))}
          </div>
        ) : (
          <Empty icon={Sprout}>
            When you mark an activity done, it appears here with your notes.
          </Empty>
        )}
      </Card>

      <Card className="flex flex-col gap-3">
        <h3 className="text-lg">Weekly reflection</h3>
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const t = weekly.trim().slice(0, 800);
            if (!t) return;
            const week = weekKeys(tk)[0]!;
            journal.update((d) => {
              d.weekly = d.weekly.filter((w) => w.week !== week);
              d.weekly.push({ week, text: t });
            });
            setWeekly("");
            toast.success("Reflection saved");
          }}
        >
          <textarea
            className="field min-h-24"
            maxLength={800}
            aria-label="Weekly reflection"
            placeholder="What went well this week? What surprised you?"
            value={weekly}
            onChange={(e) => setWeekly(e.target.value)}
          />
          <Button type="submit" size="sm" variant="outline" className="self-start">
            Save reflection
          </Button>
        </form>
        {j.weekly
          .slice()
          .reverse()
          .slice(0, 6)
          .map((w) => (
            <div key={w.week} className="flex items-start justify-between gap-2">
              <p>
                <b>Week of {formatDate(w.week)}:</b> {w.text}
              </p>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Delete reflection"
                onClick={() =>
                  journal.update((d) => {
                    d.weekly = d.weekly.filter((x) => x.week !== w.week);
                  })
                }
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          ))}
      </Card>

      <Card className="flex flex-col gap-3">
        <div>
          <h3 className="text-lg">Private notes</h3>
          <p className="text-sm text-muted-foreground">Only you can see these.</p>
        </div>
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const t = note.trim().slice(0, 1000);
            if (!t) return;
            journal.update((d) => {
              d.notes.push({ id: uid(), date: tk, text: t });
            });
            setNote("");
          }}
        >
          <textarea
            className="field min-h-24"
            maxLength={1000}
            aria-label="Private note"
            placeholder="Observations, funny moments, things to remember…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button type="submit" size="sm" variant="outline" className="self-start">
            Add note
          </Button>
        </form>
        {j.notes
          .slice()
          .reverse()
          .map((n) => (
            <div key={n.id} className="flex items-start justify-between gap-2">
              <p className="min-w-0 whitespace-pre-wrap">
                <span className="text-sm text-muted-foreground">{formatDate(n.date)}</span>
                <br />
                {n.text}
              </p>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Delete note"
                onClick={() =>
                  journal.update((d) => {
                    d.notes = d.notes.filter((x) => x.id !== n.id);
                  })
                }
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          ))}
      </Card>
    </div>
  );
}
