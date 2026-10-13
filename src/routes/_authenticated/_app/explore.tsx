import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Compass, X } from "lucide-react";
import { z } from "zod";
import { ActivityCard, useActivitySheet } from "@/components/ls/activity";
import { Empty, TONE } from "@/components/ls/bits";
import { ACTIVITIES, CATEGORIES, activityById, categoryById } from "@/content";
import { useDoc } from "@/lib/docs";
import { useFamily } from "@/lib/family";
import { searchActivities } from "@/lib/engine";

export const Route = createFileRoute("/_authenticated/_app/explore")({
  head: () => ({
    meta: [
      { title: "Explore · LittleSteps" },
      { name: "description", content: "Play-based activities across nine areas of growth." },
    ],
  }),
  validateSearch: z.object({ cat: z.string().optional() }),
  component: Explore,
});

function Explore() {
  const { child, months } = useFamily();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const sheet = useActivitySheet();
  const journal = useDoc("journal");
  const [q, setQ] = useState("");
  const [ageFit, setAgeFit] = useState(true);
  const [dur, setDur] = useState("");
  const cat = search.cat ?? "";
  const setCat = (c: string) => navigate({ search: c ? { cat: c } : {}, replace: true });

  const list = searchActivities(ACTIVITIES, {
    q,
    category: cat,
    months: ageFit ? months : null,
    maxDuration: dur ? Number(dur) : 0,
  });
  const counts = Object.fromEntries(
    CATEGORIES.map((c) => [c.id, ACTIVITIES.filter((a) => a.category === c.id).length]),
  );
  const saved = journal.value.saved.map((id) => activityById(id)).filter((a) => !!a);
  const browsing = !q && !cat;

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h1 className="text-3xl">Explore development</h1>
        <p className="mt-1 text-muted-foreground">
          {ACTIVITIES.length} play-based activities across nine areas of growth.
        </p>
      </section>
      <div className="flex flex-col gap-3">
        <input
          type="search"
          className="field"
          placeholder="Search: rhyme, bedtime, fine motor, Diwali…"
          aria-label="Search activities"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-2">
          <button className="chip" aria-pressed={ageFit} onClick={() => setAgeFit(!ageFit)}>
            Fits {child.nickname}'s age
          </button>
          <select
            className="field h-11 w-auto"
            aria-label="Maximum duration"
            value={dur}
            onChange={(e) => setDur(e.target.value)}
          >
            <option value="">Any length</option>
            {[5, 10, 15, 20].map((m) => (
              <option key={m} value={m}>
                Up to {m} min
              </option>
            ))}
          </select>
          {cat && (
            <button className="chip" aria-pressed onClick={() => setCat("")}>
              {categoryById(cat).short}
              <X className="h-4 w-4" aria-label="Clear area" />
            </button>
          )}
        </div>
      </div>

      {browsing && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl">Areas of development</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                className={`flex min-h-24 flex-col gap-1 rounded-2xl p-3.5 text-left ${TONE[c.color]}`}
                data-testid="cat-tile"
              >
                <b className="font-display text-base">{c.name}</b>
                <span className="text-sm opacity-85">{counts[c.id]} activities</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {cat && <p className="text-muted-foreground">{categoryById(cat).blurb}</p>}
      {browsing && saved.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl">Saved</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {saved.map((a) => (
              <ActivityCard key={a.id} a={a} onOpen={(id) => sheet.open(id)} />
            ))}
          </div>
        </section>
      )}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl">
          {browsing
            ? "All activities"
            : `${list.length} ${list.length === 1 ? "activity" : "activities"}`}
        </h2>
        {list.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {list.map((a) => (
              <ActivityCard key={a.id} a={a} onOpen={(id) => sheet.open(id)} />
            ))}
          </div>
        ) : (
          <Empty icon={Compass}>
            No activities match. Try fewer words or turn off the age filter.
          </Empty>
        )}
      </section>
    </div>
  );
}
