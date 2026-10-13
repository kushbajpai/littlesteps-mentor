import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Plus, Send, ShieldCheck, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Markdown, Notice } from "@/components/ls/bits";
import { COACH_SCENARIOS, CONFIG } from "@/content";
import { askCoach } from "@/lib/ai.functions";
import { useDoc } from "@/lib/docs";
import { useFamily } from "@/lib/family";
import { ageLabel, uid, type CoachMessage, type Conversation } from "@/lib/engine";
import { matchFallback, triage } from "@/lib/safety";

export const Route = createFileRoute("/_authenticated/_app/coach")({
  head: () => ({
    meta: [
      { title: "Child Coach · LittleSteps" },
      { name: "description", content: "Calm, practical guidance for everyday parenting moments." },
    ],
  }),
  component: Coach,
});

const WHY: Record<string, string> = {
  daily_limit:
    "You've used today's AI questions. They reset tomorrow. Here's our curated guide meanwhile.",
  busy: "The coach is busy right now. Try again in a little while. Here's our curated guide meanwhile.",
  ai_unavailable: "Live AI answers aren't available right now. Here's our curated guide.",
  no_credits: "Live AI answers aren't available right now. Here's our curated guide.",
  upstream: "The live answer didn't come through. Here's our curated guide meanwhile.",
};

function Coach() {
  const { months } = useFamily();
  const coach = useDoc("coach");
  const [busy, setBusy] = useState(false);
  const [stream, setStream] = useState("");
  const [input, setInput] = useState("");
  const [aiOff, setAiOff] = useState(false);
  const [memText, setMemText] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const chatEnd = useRef<HTMLDivElement | null>(null);

  const c = coach.value;
  const conv = c.conversations.find((x) => x.id === c.currentId);
  const msgs = conv?.messages ?? [];
  const past = c.conversations
    .filter((x) => x.id !== c.currentId)
    .slice()
    .reverse();
  const scrollDown = () =>
    requestAnimationFrame(() => chatEnd.current?.scrollIntoView({ block: "nearest" }));

  // Adds a message to a conversation looked up by id, so a save in between can never lose it.
  const push = (convId: string, m: CoachMessage) =>
    coach.update((d) => {
      const cv = d.conversations.find((x) => x.id === convId);
      if (cv) {
        cv.messages.push(m);
        cv.updatedAt = new Date().toISOString();
      }
    });

  async function send(raw: string) {
    const text = raw.trim().slice(0, 2000);
    if (!text || busy) return;
    let convId =
      c.currentId && c.conversations.some((x) => x.id === c.currentId) ? c.currentId : null;
    const t = triage(text);
    const userMsg: CoachMessage = {
      role: "user",
      content: text,
      at: new Date().toISOString(),
      ...(t ? { triage: t } : {}),
    };
    if (!convId) {
      const fresh: Conversation = {
        id: uid(),
        title: text.slice(0, 60),
        messages: [userMsg],
        updatedAt: new Date().toISOString(),
      };
      convId = fresh.id;
      coach.update((d) => {
        d.conversations.push(fresh);
        d.currentId = fresh.id;
      });
    } else push(convId, userMsg);
    setInput("");
    scrollDown();

    const curated = (why?: string) => {
      const urgent = t && t.level !== "professional";
      const f = urgent
        ? {
            title: "Safety first",
            body: "Please follow the steps above first. When everyone is safe, come back and I'll help you think through what happened and what to do next.",
          }
        : matchFallback(text);
      push(convId!, {
        role: "assistant",
        content: why && !urgent ? `**${why}**\n\n${f.body}` : f.body,
        source: "library",
        reason: f.title,
      });
    };
    if (aiOff) {
      curated();
      scrollDown();
      return;
    }

    const latest = coach.value.conversations.find((x) => x.id === convId)?.messages ?? [];
    const history = [...latest.filter((m) => m !== userMsg), userMsg]
      .slice(-CONFIG.maxCoachTurns)
      .map((m) => ({ role: m.role, content: m.content }));
    while (history.length && history[0]!.role !== "user") history.shift();

    setBusy(true);
    setStream("");
    const ctl = new AbortController();
    abortRef.current = ctl;
    let partial = "";
    try {
      const res = (await askCoach({ data: { messages: history }, signal: ctl.signal })) as Response;
      if (!res.ok) {
        const code = ((await res.json().catch(() => ({}))) as { code?: string }).code ?? "upstream";
        if (code === "ai_unavailable" || code === "no_credits") setAiOff(true);
        curated(WHY[code] ?? WHY["upstream"]);
      } else {
        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          partial += decoder.decode(value, { stream: true });
          setStream(partial);
          scrollDown();
        }
        if (partial.trim()) push(convId, { role: "assistant", content: partial });
        else curated(WHY["upstream"]);
      }
    } catch {
      if (ctl.signal.aborted) {
        if (partial.trim()) push(convId, { role: "assistant", content: partial, partial: true });
      } else {
        if (partial.trim()) push(convId, { role: "assistant", content: partial, partial: true });
        curated(WHY["upstream"]);
      }
    } finally {
      setBusy(false);
      setStream("");
      abortRef.current = null;
      scrollDown();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section>
        <h1 className="text-3xl">Child Coach</h1>
        <p className="mt-1 text-muted-foreground">
          Ask about tantrums, sleep, screens, eating, school worries or anything on your mind.
        </p>
      </section>
      <Notice kind="info" icon={ShieldCheck}>
        General parenting guidance, not medical or psychological advice. For health or development
        concerns, talk to your paediatrician. In an emergency call 112.
      </Notice>
      {aiOff && (
        <Notice kind="warn" title="Coach answers come from our curated guides right now">
          Live AI answers aren't available at the moment. The curated guidance still works.
        </Notice>
      )}

      {!msgs.length && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl">Common questions</h2>
          <div className="flex flex-wrap gap-2">
            {COACH_SCENARIOS.map((s) => (
              <button
                key={s.label}
                className="chip"
                data-testid="scenario"
                onClick={() => send(s.prompt)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3" aria-live="polite" data-testid="chat">
        {msgs.map((m, i) => (
          <div key={i} className="flex flex-col gap-2">
            {m.role === "user" ? (
              <>
                <div className="max-w-[92%] self-end whitespace-pre-wrap rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground">
                  {m.content}
                </div>
                {m.triage && (
                  <Notice
                    kind={m.triage.level === "professional" ? "warn" : "danger"}
                    title={m.triage.title}
                  >
                    {m.triage.text}
                  </Notice>
                )}
              </>
            ) : (
              <div
                className="max-w-[92%] self-start rounded-2xl rounded-bl-sm border bg-card px-4 py-3"
                data-testid="answer"
              >
                <Markdown text={m.content} />
                {m.source === "library" && (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    From the curated guide{m.reason ? ` · ${m.reason}` : ""}
                  </p>
                )}
                {m.partial && (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Stopped before the answer finished.
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div
            className="max-w-[92%] self-start rounded-2xl rounded-bl-sm border bg-card px-4 py-3"
            data-testid="streaming"
          >
            {stream ? (
              <Markdown text={stream} />
            ) : (
              <span className="inline-flex gap-1" aria-label="Thinking">
                {[0, 1, 2].map((k) => (
                  <i
                    key={k}
                    className="h-2 w-2 animate-pulse rounded-full bg-muted-foreground"
                    style={{ animationDelay: `${k * 0.2}s` }}
                  />
                ))}
              </span>
            )}
          </div>
        )}
        <div ref={chatEnd} />
      </section>

      <form
        className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] flex items-end gap-2 bg-background pt-2 desk:bottom-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <textarea
          className="field min-h-14"
          rows={2}
          maxLength={2000}
          placeholder="Describe what's happening…"
          aria-label="Your question"
          value={input}
          disabled={busy}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
        />
        {busy ? (
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-12 w-12"
            aria-label="Stop"
            onClick={() => abortRef.current?.abort()}
          >
            <Square aria-hidden />
          </Button>
        ) : (
          <Button type="submit" size="icon" className="h-12 w-12" aria-label="Send">
            <Send aria-hidden />
          </Button>
        )}
      </form>
      {msgs.length > 0 && !busy && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() =>
            coach.update((d) => {
              d.currentId = null;
            })
          }
        >
          <Plus aria-hidden />
          New conversation
        </Button>
      )}

      {past.length > 0 && (
        <details className="card-soft p-5" id="coach-past">
          <summary className="cursor-pointer font-semibold">Past conversations</summary>
          <div className="mt-3 flex flex-col gap-1">
            {past.map((x) => (
              <div key={x.id} className="flex items-center justify-between gap-2">
                <button
                  className="min-h-11 truncate text-left text-primary"
                  onClick={() =>
                    coach.update((d) => {
                      d.currentId = x.id;
                    })
                  }
                >
                  {x.title}
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete conversation"
                  onClick={() =>
                    coach.update((d) => {
                      d.conversations = d.conversations.filter((y) => y.id !== x.id);
                    })
                  }
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            ))}
          </div>
        </details>
      )}

      <details className="card-soft p-5" id="coach-memory">
        <summary className="cursor-pointer font-semibold">What the coach knows</summary>
        <div className="mt-3 flex flex-col gap-3">
          <label className="flex items-start justify-between gap-3">
            <span>
              Use my child's profile to personalise answers (nickname, interests, school stage,
              challenges). When off, only age is shared.
            </span>
            <Switch
              checked={c.shareProfile}
              onCheckedChange={(v) =>
                coach.update((d) => {
                  d.shareProfile = v;
                })
              }
              aria-label="Use my child's profile"
            />
          </label>
          <p className="text-sm text-muted-foreground">
            Always shared: {ageLabel(months)}, preferred language. Questions are sent to an AI model
            to generate answers.
          </p>
          {c.memory.length ? (
            <ul className="flex flex-col gap-1">
              {c.memory.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2">
                  <span>{m.text}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      coach.update((d) => {
                        d.memory = d.memory.filter((x) => x.id !== m.id);
                      })
                    }
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nothing remembered yet. Add facts you'd like the coach to keep in mind.
            </p>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const t = memText.trim().slice(0, 200);
              if (!t) return;
              coach.update((d) => {
                d.memory.push({ id: uid(), text: t });
              });
              setMemText("");
            }}
          >
            <input
              className="field"
              maxLength={200}
              placeholder="e.g. Has a baby sister since June"
              aria-label="Something for the coach to remember"
              value={memText}
              onChange={(e) => setMemText(e.target.value)}
            />
            <Button type="submit" variant="outline">
              Add
            </Button>
          </form>
        </div>
      </details>
    </div>
  );
}
