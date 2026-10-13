// Server-only: talks to Lovable AI. Never import this from client code (route files and
// *.functions.ts ship to the browser); load it inside server handlers with `await import(...)`.

const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-2.5-flash";

export type AiErrorCode =
  "ai_unavailable" | "daily_limit" | "busy" | "no_credits" | "upstream" | "invalid_json";

export class AiError extends Error {
  constructor(public code: AiErrorCode) {
    super(code);
  }
}

type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string | Part[] };

function apiKey() {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new AiError("ai_unavailable");
  return key;
}

async function call(messages: ChatMessage[], stream: boolean, signal?: AbortSignal) {
  const res = await fetch(GATEWAY, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, messages, stream }),
    ...(signal ? { signal } : {}),
  }).catch(() => {
    throw new AiError("upstream");
  });
  if (res.status === 429) throw new AiError("busy");
  if (res.status === 402) throw new AiError("no_credits");
  if (!res.ok) throw new AiError("upstream");
  return res;
}

// Whole reply as text.
export async function complete(messages: ChatMessage[]) {
  const res = await call(messages, false);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content ?? "";
  if (!text.trim()) throw new AiError("upstream");
  return text;
}

// Reply as a plain-text stream (the gateway's server-sent events reduced to the text deltas).
export async function streamText(
  messages: ChatMessage[],
  signal?: AbortSignal,
): Promise<ReadableStream<Uint8Array>> {
  const res = await call(messages, true, signal);
  const body = res.body;
  if (!body) throw new AiError("upstream");
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const data = line.trim();
          if (!data.startsWith("data:")) continue;
          const payload = data.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const delta = (JSON.parse(payload) as { choices?: { delta?: { content?: string } }[] })
              .choices?.[0]?.delta?.content;
            if (delta) controller.enqueue(encoder.encode(delta));
          } catch {
            /* a partial line; the rest arrives with the next chunk */
          }
        }
      },
    }),
  );
}

export const errorResponse = (code: AiErrorCode, status = 503) =>
  new Response(JSON.stringify({ code }), {
    status,
    headers: { "content-type": "application/json" },
  });
