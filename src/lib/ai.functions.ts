// Server functions for the AI features and account deletion. Each one runs on the server with the
// signed-in parent's identity (RLS still applies), checks the daily AI limit, and builds the
// coach's safety rules itself so a browser can't change them.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  ASSIGNMENT_TYPES,
  ageInMonths,
  ageLabel,
  sanitizeAssignment,
  todayKey,
} from "@/lib/engine";
import { childContext, coachRules, parseJsonReply, schoolExtractionPrompt } from "@/lib/safety";
import { CONFIG } from "@/content";

const turn = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(8000),
});

// Streams the coach's answer as plain text. Errors come back as JSON {code} with a non-200 status.
export const askCoach = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ messages: z.array(turn).min(1).max(CONFIG.maxCoachTurns) }))
  .handler(async ({ data, context }) => {
    const { streamText, errorResponse, AiError } = await import("./ai.server");
    const last = data.messages[data.messages.length - 1];
    if (!last || last.role !== "user") return errorResponse("upstream", 400);
    const { data: allowed } = await context.supabase.rpc("use_ai_quota");
    if (!allowed) return errorResponse("daily_limit", 429);

    const [{ data: child }, { data: coachDoc }] = await Promise.all([
      context.supabase.from("children").select("*").maybeSingle(),
      context.supabase.from("user_docs").select("data").eq("key", "coach").maybeSingle(),
    ]);
    const coach = (coachDoc?.data ?? {}) as { memory?: { text: string }[]; shareProfile?: boolean };
    const months = child
      ? ageInMonths({
          dob: child.dob,
          ageMonths: child.age_months,
          ageRecorded: child.age_recorded,
        })
      : null;
    const rules = coachRules({
      language: child?.language || "English",
      childContext: childContext(
        child
          ? {
              nickname: child.nickname,
              schoolStage: child.school_stage,
              interests: child.interests,
              challenges: child.challenges,
              adaptations: child.adaptations,
            }
          : null,
        ageLabel(months),
        coach.memory ?? [],
        coach.shareProfile !== false,
      ),
    });
    try {
      const stream = await streamText([{ role: "system", content: rules }, ...data.messages]);
      return new Response(stream, {
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });
    } catch (e) {
      return errorResponse(e instanceof AiError ? e.code : "upstream");
    }
  });

type AiResult<T> = { ok: true; data: T } | { ok: false; code: string };

// Reads a school note (text and/or a photo) into a structured plan. The note is untrusted input.
export const readSchoolNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      text: z.string().max(6000),
      image: z
        .string()
        .regex(/^data:image\/(jpeg|png|webp);base64,/)
        .max(2_800_000)
        .optional(),
    }),
  )
  .handler(async ({ data, context }): Promise<AiResult<ReturnType<typeof sanitizeAssignment>>> => {
    const { complete, AiError } = await import("./ai.server");
    const { data: allowed } = await context.supabase.rpc("use_ai_quota");
    if (!allowed) return { ok: false, code: "daily_limit" };
    const prompt = schoolExtractionPrompt(
      data.text,
      todayKey(),
      ASSIGNMENT_TYPES.map((t) => t.id),
    );
    try {
      const reply = await complete([
        {
          role: "user",
          content: data.image
            ? [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: data.image } },
              ]
            : prompt,
        },
      ]);
      return { ok: true, data: sanitizeAssignment(parseJsonReply(reply)) };
    } catch (e) {
      return {
        ok: false,
        code:
          e instanceof AiError
            ? e.code
            : e instanceof Error && e.message === "invalid_json"
              ? "invalid_json"
              : "upstream",
      };
    }
  });

// Translates the "What you can say" phrases into the parent's language.
export const translatePhrases = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({ phrases: z.array(z.string().max(300)).min(1).max(6), language: z.string().max(30) }),
  )
  .handler(async ({ data, context }): Promise<AiResult<string[]>> => {
    const { complete, AiError } = await import("./ai.server");
    const { data: allowed } = await context.supabase.rpc("use_ai_quota");
    if (!allowed) return { ok: false, code: "daily_limit" };
    try {
      const reply = await complete([
        {
          role: "user",
          content: `Translate these short phrases that a parent says to a young child into natural, simple, warm ${data.language}. Use the script normally used for ${data.language} (for Hinglish use Roman script). Reply with only a JSON array of strings in the same order.\n\n${JSON.stringify(data.phrases)}`,
        },
      ]);
      const arr = parseJsonReply(reply);
      return {
        ok: true,
        data: (Array.isArray(arr) ? arr : []).slice(0, 6).map((x) => String(x).slice(0, 300)),
      };
    } catch (e) {
      return { ok: false, code: e instanceof AiError ? e.code : "upstream" };
    }
  });

// Deletes the signed-in parent's account. Every table cascades from the account, so all their data goes too.
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(context.userId);
    if (error) throw new Error("Couldn't delete the account. Please try again.");
    return { ok: true };
  });
