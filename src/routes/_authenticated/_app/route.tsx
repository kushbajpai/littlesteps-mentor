import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand";
import { PRIMARY_NAV, MORE_NAV } from "@/components/app-nav";
import { ageInMonths, ageShort, childQuery } from "@/lib/child";
import { ActivitySheetProvider } from "@/components/ls/activity";
import { prefetchAllDocs } from "@/lib/docs";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/_app")({
  beforeLoad: async ({ context }) => {
    const [child] = await Promise.all([
      context.queryClient.ensureQueryData(childQuery),
      prefetchAllDocs(context.queryClient),
    ]);
    if (!child) throw redirect({ to: "/onboarding" });
  },
  component: AppShell,
});

function AppShell() {
  const { data: child } = useSuspenseQuery(childQuery);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [moreOpen, setMoreOpen] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [resetting, setResetting] = useState(false);

  if (!child) return null;
  const short = ageShort(ageInMonths(child));
  const moreActive = MORE_NAV.some((n) => path.startsWith(n.to));

  async function startReal() {
    if (!child) return;
    setResetting(true);
    await supabase.rpc("delete_my_data");
    qc.removeQueries({ queryKey: ["doc"] });
    qc.setQueryData(childQuery.queryKey, null);
    navigate({ to: "/onboarding", replace: true });
  }

  return (
    <div className="min-h-screen desk:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-1 border-r bg-card p-4 desk:flex">
        <Link to="/today" className="mb-6 px-2 py-1">
          <BrandMark />
        </Link>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {[...PRIMARY_NAV, ...MORE_NAV].map((n) => {
            const active = path.startsWith(n.to);
            return (
              <Link
                key={n.to}
                to={n.to}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium transition-colors ${active ? "bg-blue text-blue-ink" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
                aria-current={active ? "page" : undefined}
              >
                <n.icon className="h-5 w-5" aria-hidden /> {n.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b bg-background/90 px-4 py-2 backdrop-blur">
          <Link to="/today" className="desk:invisible" aria-label="LittleSteps home">
            <BrandMark />
          </Link>
          <Link
            to="/profile"
            className="inline-flex min-h-11 max-w-[60%] items-center gap-1 truncate rounded-full bg-peach px-4 text-sm font-semibold text-peach-ink"
          >
            <span className="truncate">{child.nickname}</span>
            {short && <span className="shrink-0">· {short}</span>}
          </Link>
        </header>

        {child.is_sample && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-lavender px-4 py-3 text-lavender-ink">
            <p className="font-medium">You're viewing a sample family</p>
            <Button size="sm" onClick={startReal} disabled={resetting}>
              Set up for my child
            </Button>
          </div>
        )}

        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-6 desk:pb-12">
          <ActivitySheetProvider>
            <Outlet />
          </ActivitySheetProvider>
        </main>
      </div>

      {/* Phone bottom nav */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] desk:hidden"
      >
        {PRIMARY_NAV.map((n) => {
          const active = path.startsWith(n.to);
          return (
            <Link
              key={n.to}
              to={n.to}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium ${active ? "text-primary" : "text-muted-foreground"}`}
            >
              <n.icon className="h-6 w-6" aria-hidden />
              {n.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium ${moreActive ? "text-primary" : "text-muted-foreground"}`}
        >
          <MoreHorizontal className="h-6 w-6" aria-hidden />
          More
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl pb-8">
          <SheetHeader>
            <SheetTitle className="font-display text-xl">More</SheetTitle>
          </SheetHeader>
          <nav className="grid gap-1 px-2">
            {MORE_NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setMoreOpen(false)}
                className="flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium hover:bg-secondary"
              >
                <n.icon className="h-5 w-5 text-primary" aria-hidden />
                {n.label}
              </Link>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
}
