import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActivityCard, useActivitySheet } from "@/components/ls/activity";
import { Card, Empty, Notice } from "@/components/ls/bits";
import { ACTIVITIES } from "@/content";
import { useDoc } from "@/lib/docs";
import { todayKey, uid, weekKeys } from "@/lib/engine";
import { Leaf } from "lucide-react";

export const Route = createFileRoute("/_authenticated/_app/habits")({
  head: () => ({
    meta: [
      { title: "Habits & Yoga · LittleSteps" },
      { name: "description", content: "Small routines, practised together." },
    ],
  }),
  component: Habits,
});

function Habits() {
  const habits = useDoc("habits");
  const sheet = useActivitySheet();
  const [name, setName] = useState("");
  const [steps, setSteps] = useState("");
  const h = habits.value;
  const tk = todayKey();
  const week = weekKeys(tk);
  const on = h.list.filter((x) => x.on);
  const practiced = week.filter((k) => (h.logs[k] ?? []).length).length;
  const yoga = ACTIVITIES.filter((a) => a.category === "mindfulness");

  const toggle = (id: string, day: string) =>
    habits.update((d) => {
      const list = d.logs[day] ?? [];
      d.logs[day] = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      if (!d.logs[day]!.length) delete d.logs[day];
    });

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h1 className="text-3xl">Habits & Yoga</h1>
        <p className="mt-1 text-muted-foreground">
          Small routines, practised together. Missed days are normal. Just pick up again.
        </p>
      </section>
      <Card>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl">This week</h2>
          <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-mint-ink">
            {practiced
              ? `${practiced} ${practiced === 1 ? "day" : "days"} practised`
              : "A fresh week"}
          </span>
        </div>
        {on.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] border-separate border-spacing-1">
              <thead>
                <tr>
                  <th />
                  {week.map((k, i) => (
                    <th key={k} className="text-xs font-semibold text-muted-foreground">
                      {"MTWTFSS"[i]}
                      <br />
                      {Number(k.slice(8))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {on.map((x) => (
                  <tr key={x.id}>
                    <td className="pr-2 text-sm font-semibold">
                      {x.name}
                      <small className="block font-normal text-muted-foreground">{x.when}</small>
                    </td>
                    {week.map((k) => {
                      const done = (h.logs[k] ?? []).includes(x.id);
                      return (
                        <td key={k}>
                          <button
                            className={`mx-auto grid h-9 w-9 place-items-center rounded-xl border ${done ? "border-transparent bg-mint text-mint-ink" : "bg-card"} disabled:opacity-35`}
                            aria-pressed={done}
                            disabled={k > tk}
                            aria-label={`${x.name} on ${k}${done ? ", done" : ""}`}
                            data-testid={`hcell-${x.id}-${k}`}
                            onClick={() => toggle(x.id, k)}
                          >
                            {done && <Check className="h-4 w-4" aria-hidden />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon={Leaf}>No habits switched on. Choose one or two below.</Empty>
        )}
      </Card>

      {on.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl">Routine cards</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {on.map((x) => (
              <div
                key={x.id}
                className="flex flex-col gap-2 rounded-[var(--radius)] bg-secondary p-4"
              >
                <h3 className="text-lg">{x.name}</h3>
                <ol className="space-y-2">
                  {x.steps.map((s, i) => (
                    <li key={i} className="grid grid-cols-[1.9rem_1fr] items-start gap-2.5">
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-blue text-sm font-bold text-blue-ink">
                        {i + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>
      )}

      <details className="card-soft p-5" id="habits-manage">
        <summary className="cursor-pointer font-semibold">Choose habits</summary>
        <div className="mt-3 flex flex-col gap-1">
          {h.list.map((x) => (
            <div key={x.id} className="flex items-center justify-between gap-2">
              <label className="flex min-h-11 flex-1 items-center gap-3">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-[var(--color-primary)]"
                  checked={x.on}
                  data-testid={`hb-${x.id}`}
                  onChange={(e) =>
                    habits.update((d) => {
                      const y = d.list.find((z) => z.id === x.id);
                      if (y) y.on = e.target.checked;
                    })
                  }
                />
                {x.name}
              </label>
              {x.custom && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    habits.update((d) => {
                      d.list = d.list.filter((z) => z.id !== x.id);
                    })
                  }
                >
                  Remove
                </Button>
              )}
            </div>
          ))}
          <form
            className="mt-2 flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = name.trim().slice(0, 60);
              if (!n) return;
              const s = steps
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean)
                .slice(0, 8);
              habits.update((d) => {
                d.list.push({
                  id: "c-" + uid(),
                  name: n,
                  when: "",
                  steps: s,
                  on: true,
                  custom: true,
                });
              });
              setName("");
              setSteps("");
            }}
          >
            <label className="font-semibold" htmlFor="hb-name">
              Add your own
            </label>
            <input
              id="hb-name"
              className="field"
              maxLength={60}
              placeholder="e.g. Put shoes on the rack"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              className="field"
              maxLength={200}
              aria-label="Steps"
              placeholder="Steps, separated by commas (optional)"
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
            />
            <Button type="submit" variant="outline" className="self-start">
              Add habit
            </Button>
          </form>
        </div>
      </details>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl">Yoga and calm activities</h2>
        <Notice kind="safety">
          Keep yoga playful and gentle. Never force a pose, hold breath, or continue if anything
          hurts.
        </Notice>
        <div className="grid gap-3 sm:grid-cols-2">
          {yoga.map((a) => (
            <ActivityCard key={a.id} a={a} onOpen={(id) => sheet.open(id)} />
          ))}
        </div>
      </section>
    </div>
  );
}
