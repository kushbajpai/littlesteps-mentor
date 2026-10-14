import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Download, RefreshCw, Send, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Bars, Card, Empty, StarText } from "@/components/ls/bits";
import { CONFIG } from "@/content";
import { supabase } from "@/integrations/supabase/client";
import {
  FEEDBACK_PARTS,
  feedbackCsv,
  formatDate,
  sanitizeFeedback,
  summarizeFeedback,
  todayKey,
  type FeedbackEntry,
} from "@/lib/engine";
import { saveFile } from "@/lib/files";

export const Route = createFileRoute("/_authenticated/_app/feedback")({
  head: () => ({
    meta: [
      { title: "Feedback · LittleSteps" },
      { name: "description", content: "Tell us what's helping your family." },
    ],
  }),
  component: Feedback,
});

const LABEL = [
  "Tap a star",
  "Not helpful",
  "Slightly helpful",
  "Helpful",
  "Very helpful",
  "Love it",
];
type Row = {
  user_id: string;
  overall: number;
  parts: unknown;
  comment: string;
  updated_at: string;
};
const toEntry = (r: Row) => ({
  id: r.user_id,
  overall: r.overall,
  parts: r.parts,
  comment: r.comment,
  at: r.updated_at,
});

const meQuery = {
  queryKey: ["me"],
  queryFn: async () => (await supabase.auth.getSession()).data.session?.user ?? null,
  staleTime: Infinity,
};

function Feedback() {
  const qc = useQueryClient();
  const me = useQuery(meQuery);
  const uidv = me.data?.id;
  const mine = useQuery({
    queryKey: ["feedback", "mine", uidv],
    enabled: !!uidv,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feedback")
        .select("*")
        .eq("user_id", uidv!)
        .maybeSingle();
      if (error) throw error;
      return data ? sanitizeFeedback(toEntry(data as Row)) : null;
    },
  });
  const owner = useQuery({
    queryKey: ["is-owner", uidv],
    enabled: !!uidv,
    staleTime: Infinity,
    queryFn: async () => {
      const { data } = await supabase.rpc("has_role", { _user_id: uidv!, _role: "admin" });
      return !!data;
    },
  });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<FeedbackEntry>({
    overall: null,
    parts: {},
    comment: "",
    at: "",
  });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (mine.data) setDraft(mine.data);
  }, [mine.data]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.overall) {
      toast.error("Please choose an overall rating first.");
      return;
    }
    setBusy(true);
    const clean = sanitizeFeedback(draft);
    const { error } = await supabase.from("feedback").upsert(
      {
        user_id: uidv!,
        overall: clean.overall!,
        parts: clean.parts,
        comment: clean.comment,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    setBusy(false);
    if (error) {
      toast.error("Couldn't send your feedback. Please try again.");
      return;
    }
    toast.success("Thank you! Your feedback was sent.");
    setEditing(false);
    await qc.invalidateQueries({ queryKey: ["feedback"] });
  }

  const loading = me.isLoading || mine.isLoading;
  const m = mine.data;
  return (
    <div className="flex flex-col gap-5">
      <section>
        <h1 className="text-3xl">Feedback</h1>
        <p className="mt-1 text-muted-foreground">
          Tell us what's helping your family and what isn't. It takes about a minute.
        </p>
      </section>
      {loading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : m && !editing ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-2xl">Thank you!</h2>
          <p className="text-muted-foreground">
            Your feedback has been sent to the person who shared this app.
            {m.at ? ` Sent ${formatDate(m.at.slice(0, 10))}.` : ""}
          </p>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Overall
            </span>
            <StarText n={m.overall ?? 0} />
          </div>
          {Object.keys(m.parts).length > 0 && (
            <ul className="flex flex-col gap-1">
              {FEEDBACK_PARTS.filter((p) => m.parts[p.id]).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2">
                  <span>{p.name}</span>
                  <StarText n={m.parts[p.id]!} />
                </li>
              ))}
            </ul>
          )}
          {m.comment && (
            <p className="whitespace-pre-wrap rounded-xl bg-secondary p-3">{m.comment}</p>
          )}
          <Button
            variant="outline"
            className="self-start"
            onClick={() => {
              setDraft(m);
              setEditing(true);
            }}
          >
            Change my feedback
          </Button>
        </Card>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <Card className="flex flex-col gap-2">
            <h3 className="text-lg">How would you rate {CONFIG.productName} overall?</h3>
            <Stars
              label="Overall rating"
              value={draft.overall ?? 0}
              big
              onChange={(n) => setDraft({ ...draft, overall: n })}
            />
            <p className="text-sm text-muted-foreground">{LABEL[draft.overall ?? 0]}</p>
          </Card>
          <Card className="flex flex-col gap-3">
            <div>
              <h3 className="text-lg">Which parts did you like?</h3>
              <p className="text-sm text-muted-foreground">
                Rate the parts you've tried. Leave the stars empty for anything you haven't used.
              </p>
            </div>
            {FEEDBACK_PARTS.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-col">
                  <span className="font-semibold">{p.name}</span>
                  {draft.parts[p.id] ? (
                    <button
                      type="button"
                      className="self-start text-sm text-primary underline"
                      onClick={() => {
                        const parts = { ...draft.parts };
                        delete parts[p.id];
                        setDraft({ ...draft, parts });
                      }}
                    >
                      Clear (haven't used)
                    </button>
                  ) : (
                    <span className="text-sm text-muted-foreground">Not rated</span>
                  )}
                </div>
                <Stars
                  label={`${p.name} rating`}
                  value={draft.parts[p.id] ?? 0}
                  onChange={(n) => setDraft({ ...draft, parts: { ...draft.parts, [p.id]: n } })}
                />
              </div>
            ))}
          </Card>
          <Card className="flex flex-col gap-2">
            <label htmlFor="fb-comment" className="font-semibold">
              Anything you'd like to tell us?
            </label>
            <span className="text-sm text-muted-foreground">
              What helped? What was confusing? What should we add?
            </span>
            <textarea
              id="fb-comment"
              className="field min-h-28"
              maxLength={1000}
              value={draft.comment}
              onChange={(e) => setDraft({ ...draft, comment: e.target.value })}
            />
          </Card>
          <p className="text-sm text-muted-foreground">
            The person who shared this app will see your feedback with your name. It doesn't include
            your child's details or your notes.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              <Send aria-hidden />
              {m ? "Update feedback" : "Send feedback"}
            </Button>
            {m && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setDraft(m);
                  setEditing(false);
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
      {owner.data && <OwnerSummary />}
    </div>
  );
}

function Stars({
  value,
  onChange,
  label,
  big,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  big?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={n <= value}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(n)}
          className={`grid place-items-center rounded-lg ${big ? "h-12 w-12" : "h-10 w-10"}`}
        >
          <Star
            className={`${big ? "h-8 w-8" : "h-6 w-6"} ${n <= value ? "fill-star text-star" : "text-border"}`}
            aria-hidden
          />
        </button>
      ))}
    </div>
  );
}

// Only the app owner (admin role) can read everyone's feedback; the database enforces this too.
function OwnerSummary() {
  const all = useQuery({
    queryKey: ["feedback", "all"],
    queryFn: async () => {
      const [fb, ppl] = await Promise.all([
        supabase.from("feedback").select("*"),
        supabase.from("profiles").select("user_id, display_name, email"),
      ]);
      if (fb.error) throw fb.error;
      const people: Record<string, { name?: string; email?: string }> = {};
      for (const p of ppl.data ?? [])
        people[p.user_id] = {
          ...(p.display_name ? { name: p.display_name } : {}),
          ...(p.email ? { email: p.email } : {}),
        };
      return { entries: (fb.data as Row[]).map(toEntry), people };
    },
  });

  async function download() {
    if (!all.data) return;
    const csv = feedbackCsv(all.data.entries, all.data.people);
    const r = await saveFile(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      `littlesteps-feedback-${todayKey()}.csv`,
    );
    if (r !== "cancelled") toast.success("Spreadsheet ready");
  }

  const sum = all.data ? summarizeFeedback(all.data.entries) : null;
  const maxDist = sum ? Math.max(1, ...sum.dist.map((x) => x.count)) : 1;
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl">Feedback from parents</h2>
        <div className="flex flex-wrap gap-2">
          {sum && sum.count > 0 && (
            <Button size="sm" onClick={download}>
              <Download aria-hidden />
              Download spreadsheet
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => all.refetch()}
            disabled={all.isFetching}
          >
            <RefreshCw aria-hidden />
            Refresh
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Only you can see this section and download the spreadsheet, because you own the app.
      </p>
      {all.isError ? (
        <p className="text-destructive">Couldn't load feedback. Try Refresh.</p>
      ) : !sum ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : !sum.count ? (
        <Empty icon={Star}>No feedback yet. It appears here as parents send it.</Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col rounded-2xl bg-secondary p-3.5">
              <b className="font-display text-2xl">{sum.overall?.toFixed(1)}</b>
              <span className="text-sm text-muted-foreground">average out of 5</span>
            </div>
            <div className="flex flex-col rounded-2xl bg-secondary p-3.5">
              <b className="font-display text-2xl">{sum.count}</b>
              <span className="text-sm text-muted-foreground">
                {sum.count === 1 ? "parent" : "parents"} responded
              </span>
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-lg">Overall ratings</h3>
            <Bars
              rows={sum.dist.map((x) => ({
                label: "★".repeat(x.stars),
                value: x.count,
                max: maxDist,
                display: String(x.count),
              }))}
            />
          </div>
          <div>
            <h3 className="mb-2 text-lg">By part of the app</h3>
            <Bars
              rows={sum.parts.map((p) => ({
                label: p.name,
                value: p.avg ?? 0,
                max: 5,
                display: p.avg == null ? "–" : p.avg.toFixed(1),
              }))}
            />
            <p className="mt-1 text-sm text-muted-foreground">
              Average out of 5. Parts nobody has rated show “–”.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-lg">Responses</h3>
            {sum.responses.map((r, i) => {
              const who = (r.from && all.data!.people[r.from]) || {};
              const rated = FEEDBACK_PARTS.filter((p) => r.parts[p.id]);
              return (
                <div key={r.from ?? i} className="flex flex-col gap-1 rounded-xl bg-secondary p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span>
                      <b>{who.name || "Name not shared"}</b>
                      {who.email && (
                        <span className="ml-1.5 text-sm text-muted-foreground">{who.email}</span>
                      )}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {formatDate(r.at.slice(0, 10))}
                    </span>
                  </div>
                  <StarText n={r.overall} />
                  {rated.length > 0 && (
                    <p className="text-sm text-muted-foreground">
                      {rated.map((p) => `${p.name} ${r.parts[p.id]}/5`).join(" · ")}
                    </p>
                  )}
                  {r.comment && <p className="whitespace-pre-wrap">{r.comment}</p>}
                </div>
              );
            })}
          </div>
        </>
      )}
    </Card>
  );
}
