import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Calendar, Check, Clock, Leaf, Play, RefreshCw, School } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ActivityBody,
  ActivityCard,
  CompleteForm,
  SaveToggle,
  useActivitySheet,
} from "@/components/ls/activity";
import { Card, CatPill, Notice } from "@/components/ls/bits";
import { ACTIVITIES, CATEGORIES, activityById, type Activity } from "@/content";
import { useDoc } from "@/lib/docs";
import { useFamily, useRecordCompletion } from "@/lib/family";
import {
  ageLabel,
  currentPlanDay,
  daysBetween,
  recommend,
  themeForDate,
  todayKey,
  uid,
  weekKeys,
} from "@/lib/engine";
import { readReminders } from "@/lib/child";

export const Route = createFileRoute("/_authenticated/_app/today")({
  head: () => ({
    meta: [
      { title: "Today · LittleSteps" },
      { name: "description", content: "Your small step for today." },
    ],
  }),
  component: Today,
});

const greeting = (h: number) =>
  h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";

function Today() {
  const { child, profile, months } = useFamily();
  const journal = useDoc("journal");
  const plans = useDoc("plans");
  const sheet = useActivitySheet();
  const record = useRecordCompletion();
  const tk = todayKey();
  const [seen, setSeen] = useState<string[]>([]);
  const [alts, setAlts] = useState<Activity[] | null>(null);
  const [completing, setCompleting] = useState(false);

  const rec = useMemo(
    () => recommend(ACTIVITIES, profile, journal.value, tk),
    [profile, journal.value, tk],
  );
  const pinnedId = journal.value.daily[tk];
  const pinned = pinnedId ? activityById(pinnedId) : undefined;
  const a = pinned ?? rec.activity;
  const isFallback = !pinned && rec.fallback;
  const alternatives = (alts ?? rec.alternatives).filter((x) => x.id !== a.id);

  // Keep today's pick for the whole day (and across devices) once the journal has loaded.
  const { loading, update } = journal;
  useEffect(() => {
    if (!loading && !pinned && !rec.fallback)
      update((j) => {
        j.daily[tk] = rec.activity.id;
      });
  }, [loading, pinned, rec.fallback, rec.activity.id, tk, update]);

  const doneToday = journal.value.completions.some((c) => c.date === tk && c.activityId === a.id);
  const setToday = (next: Activity, nextAlts: Activity[]) => {
    update((j) => {
      j.daily[tk] = next.id;
    });
    setAlts(nextAlts);
    setCompleting(false);
  };

  function anotherIdea() {
    if (isFallback) {
      toast("There's one everyday idea for this age for now.");
      return;
    }
    const r = recommend(ACTIVITIES, profile, journal.value, tk, {
      exclude: [a.id, ...seen],
      salt: uid(),
    });
    if (r.fallback) {
      setSeen([]);
      toast("You've seen all the matches for today. Starting over.");
      const again = recommend(ACTIVITIES, profile, journal.value, tk, {
        exclude: [a.id],
        salt: uid(),
      });
      if (!again.fallback) setToday(again.activity, again.alternatives);
      return;
    }
    setSeen((s) => [...s, a.id].slice(-20));
    setToday(r.activity, r.alternatives);
  }
  function shorter() {
    const r = recommend(ACTIVITIES, profile, journal.value, tk, {
      maxDuration: 5,
      exclude: [a.id],
      salt: uid(),
    });
    if (r.fallback) {
      toast("No 5-minute activities fit right now");
      return;
    }
    setToday(r.activity, r.alternatives);
  }
  function pickArea(cat: string) {
    if (!cat) return;
    const r = recommend(ACTIVITIES, profile, journal.value, tk, {
      category: cat,
      exclude: [a.id],
      salt: uid(),
    });
    if (r.fallback) {
      toast("Nothing in that area fits right now");
      return;
    }
    setToday(r.activity, r.alternatives);
  }

  const plan = plans.value.active;
  const pday = plan && !plan.paused ? currentPlanDay(plan, tk) : null;
  const pdayAct = pday ? activityById(pday.activityId) : undefined;
  const week = weekKeys(tk);
  const doneDays = new Set(journal.value.completions.map((c) => c.date));
  const theme = themeForDate(tk);

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h1 className="text-3xl">
          {greeting(new Date().getHours())}
          {child.parent_name?.trim() ? `, ${child.parent_name.trim()}` : ""}
        </h1>
        <p className="mt-1 text-muted-foreground">
          {child.nickname} is {ageLabel(months)}. Today's theme: <strong>{theme.label}</strong>.
        </p>
      </section>

      <Reminders />

      <section className="card-soft flex min-w-0 flex-col gap-4 p-5" aria-labelledby="tip-title">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Today's activity
          </p>
          <CatPill id={a.category} />
        </div>
        <h2 id="tip-title" className="text-3xl">
          {a.title}
        </h2>
        {isFallback &&
          (months != null && months < 21 ? (
            <Notice kind="info" title="Activities start at age 2">
              Until then, talking, singing, reading and playing together are what matter most. Here
              is one everyday idea to enjoy.
            </Notice>
          ) : (
            <Notice kind="info">
              Showing a simple everyday activity while we find the best match.
            </Notice>
          ))}
        {doneToday && (
          <Notice kind="calm" title="Done today">
            Lovely work. Your note is saved in Growth Journey.
          </Notice>
        )}
        <ActivityBody key={a.id} a={a} months={months} />
        {completing ? (
          <CompleteForm
            a={a}
            onCancel={() => setCompleting(false)}
            onSave={(v) => {
              record(a.id, v);
              setCompleting(false);
            }}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => sheet.open(a.id, { focus: true })}>
                <Play aria-hidden />
                Start activity
              </Button>
              {!doneToday && (
                <Button variant="outline" onClick={() => setCompleting(true)}>
                  <Check aria-hidden />
                  Mark done
                </Button>
              )}
              <SaveToggle id={a.id} />
            </div>
            <hr className="border-border" />
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={anotherIdea}>
                <RefreshCw aria-hidden />
                Another idea
              </Button>
              <Button variant="outline" size="sm" onClick={shorter}>
                <Clock aria-hidden />A 5-minute one
              </Button>
              <select
                aria-label="Choose an area"
                className="field h-9 min-h-9 w-auto py-1 text-sm"
                value=""
                onChange={(e) => pickArea(e.target.value)}
              >
                <option value="">Choose an area…</option>
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </section>

      {pday && pdayAct && plan && (
        <Card soft>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Your plan · Day {pday.day} of {plan.length}
            </p>
            <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-mint-ink">
              {plan.goalName}
            </span>
          </div>
          <h3 className="text-xl">{pdayAct.title}</h3>
          <p className="text-muted-foreground">{pdayAct.objective}</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => sheet.open(pdayAct.id, { planDay: pday.day })}
            >
              Open
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/plans">See plan</Link>
            </Button>
          </div>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between">
          <h3 className="text-xl">This week</h3>
          <Link to="/journey" className="text-sm font-semibold text-primary">
            History
          </Link>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {week.map((k, i) => (
            <div key={k} className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
              <span>{"MTWTFSS"[i]}</span>
              <span
                className={`grid h-8 w-8 place-items-center rounded-full ${doneDays.has(k) ? "bg-mint text-mint-ink" : "border-2 border-dashed border-border"} ${k === tk ? "outline outline-2 outline-primary" : ""}`}
                aria-label={`${k}${doneDays.has(k) ? ", played together" : ""}`}
                data-today={k === tk || undefined}
                data-done={doneDays.has(k) || undefined}
              >
                {doneDays.has(k) && <Check className="h-4 w-4" aria-hidden />}
              </span>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Some days will be busy. Any day you play together counts. There's nothing to catch up on.
        </p>
      </Card>

      {alternatives.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-xl">Other ideas for today</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {alternatives.slice(0, 3).map((x) => (
              <ActivityCard key={x.id} a={x} onOpen={(id) => sheet.open(id)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// Gentle in-app reminders (the app never sends notifications).
function Reminders() {
  const { child } = useFamily();
  const r = readReminders(child.reminders);
  const school = useDoc("school");
  const journal = useDoc("journal");
  const habits = useDoc("habits");
  const tk = todayKey();
  const due: { id: string; title: string; text: string }[] = [];
  if (r.school) {
    for (const as of school.value.assignments) {
      if (as.done || !as.dueDate) continue;
      const days = daysBetween(tk, as.dueDate);
      if (days >= 0 && days <= 2)
        due.push({
          id: as.id,
          title: as.title,
          text: `Due ${days === 0 ? "today" : days === 1 ? "tomorrow" : "in 2 days"}. ${as.checklist.filter((c) => c.done).length} of ${as.checklist.length} steps ready.`,
        });
    }
  }
  const weekStart = weekKeys(tk)[0]!;
  const showWeekly =
    r.weekly &&
    new Date().getDay() === 0 &&
    !journal.value.weekly.some((w) => w.week === weekStart);
  const showHabits =
    r.habits && !(habits.value.logs[tk] ?? []).length && new Date().getHours() >= 17;
  if (!due.length && !showWeekly && !showHabits) return null;
  const cls = "flex items-start gap-3 rounded-2xl px-4 py-3";
  return (
    <section className="flex flex-col gap-2" aria-label="Reminders">
      {due.map((d) => (
        <Link
          key={d.id}
          to="/school"
          search={{ open: d.id }}
          className={`${cls} bg-peach text-peach-ink`}
        >
          <School className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <span>
            <strong className="block">{d.title}</strong>
            {d.text}
          </span>
        </Link>
      ))}
      {showWeekly && (
        <Link to="/journey" className={`${cls} bg-blue text-blue-ink`}>
          <Calendar className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <span>
            <strong className="block">Weekly reflection</strong>When you have two minutes, note what
            went well this week.
          </span>
        </Link>
      )}
      {showHabits && (
        <Link to="/habits" className={`${cls} bg-mint text-mint-ink`}>
          <Leaf className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <span>
            <strong className="block">Habits</strong>If you practised any routines today, you can
            tick them off.
          </span>
        </Link>
      )}
    </section>
  );
}
