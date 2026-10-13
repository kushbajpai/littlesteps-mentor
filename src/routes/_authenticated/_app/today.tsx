import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Sun } from "lucide-react";
import { ageInMonths, ageLabel, childQuery } from "@/lib/child";

export const Route = createFileRoute("/_authenticated/_app/today")({
  head: () => ({ meta: [{ title: "Today · LittleSteps" }, { name: "description", content: "Your small step for today." }] }),
  component: Today,
});

function greeting(h: number) {
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Today() {
  const { data: child } = useSuspenseQuery(childQuery);
  if (!child) return null;
  const age = ageLabel(ageInMonths(child));
  const name = child.parent_name?.trim();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl">{greeting(new Date().getHours())}{name ? `, ${name}` : ""}</h1>
        <p className="mt-1 text-lg text-muted-foreground">{age ? `${child.nickname} is ${age}` : child.nickname}</p>
      </div>
      <div className="card-soft flex items-center gap-4 bg-mint p-6 text-mint-ink">
        <Sun className="h-10 w-10 shrink-0" aria-hidden />
        <div>
          <p className="font-display text-xl font-semibold">Today's small step</p>
          <p>Your daily activity will appear here soon.</p>
        </div>
      </div>
    </div>
  );
}
