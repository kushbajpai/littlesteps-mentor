// Each parent's app data, stored as one JSON document per area in `user_docs` (RLS: own rows only).
// Same document shapes as the tested claude.ai version, so its logic carries over unchanged.
import { queryOptions, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { DEFAULT_HABITS } from "@/content";
import {
  trimLogs,
  type Coach,
  type Habits,
  type Journal,
  type Plans,
  type School,
} from "@/lib/engine";

export type Docs = { journal: Journal; habits: Habits; plans: Plans; school: School; coach: Coach };
export type DocKey = keyof Docs;
export const DOC_KEYS: DocKey[] = ["journal", "habits", "plans", "school", "coach"];

export function defaultDoc<K extends DocKey>(key: K): Docs[K] {
  const d: Docs = {
    journal: { completions: [], saved: [], daily: {}, notes: [], weekly: [] },
    habits: { list: DEFAULT_HABITS.map((h) => ({ ...h, steps: [...h.steps] })), logs: {} },
    plans: { active: null, history: [] },
    school: { assignments: [] },
    coach: { conversations: [], currentId: null, memory: [], shareProfile: true },
  };
  return d[key];
}

// Keep every document well under the 256 KiB limit. Trims in place so anything holding a
// reference (such as a coach answer still streaming in) keeps pointing at the saved object.
export function compact<K extends DocKey>(key: K, v: Docs[K]): Docs[K] {
  if (key === "journal") {
    const j = v as Journal;
    j.completions = j.completions.slice(-800);
    j.notes = j.notes.slice(-200);
    j.weekly = j.weekly.slice(-60);
    const days = Object.keys(j.daily).sort().slice(-120);
    j.daily = Object.fromEntries(days.map((d) => [d, j.daily[d]!]));
  }
  if (key === "habits") (v as Habits).logs = trimLogs((v as Habits).logs, 180);
  if (key === "plans") (v as Plans).history = (v as Plans).history.slice(-12);
  if (key === "school") (v as School).assignments = (v as School).assignments.slice(-80);
  if (key === "coach") {
    const c = v as Coach;
    c.conversations = c.conversations.slice(-12);
    for (const conv of c.conversations) conv.messages = conv.messages.slice(-30);
    c.memory = c.memory.slice(-30);
  }
  return v;
}

export const docQuery = <K extends DocKey>(key: K) =>
  queryOptions({
    queryKey: ["doc", key],
    queryFn: async (): Promise<Docs[K]> => {
      const { data, error } = await supabase
        .from("user_docs")
        .select("data")
        .eq("key", key)
        .maybeSingle();
      if (error) throw error;
      return { ...defaultDoc(key), ...((data?.data as object | null) ?? {}) } as Docs[K];
    },
    staleTime: Infinity,
  });

// Loads all of a parent's documents in one request (when the app opens), so moving between
// sections never waits on the network.
export async function prefetchAllDocs(qc: QueryClient) {
  if (DOC_KEYS.every((k) => qc.getQueryData(["doc", k]) !== undefined)) return;
  const { data, error } = await supabase.from("user_docs").select("key, data");
  if (error) return; // each page falls back to loading its own document
  const byKey = new Map((data ?? []).map((r) => [r.key, r.data]));
  for (const key of DOC_KEYS) {
    if (qc.getQueryData(["doc", key]) !== undefined) continue;
    qc.setQueryData(["doc", key], {
      ...defaultDoc(key),
      ...((byKey.get(key) as object | null) ?? {}),
    });
  }
}

// One write at a time per document, in the order changes were made.
const writeChains = new Map<DocKey, Promise<unknown>>();

async function writeDoc<K extends DocKey>(key: K, value: Docs[K]) {
  const { error } = await supabase
    .from("user_docs")
    .upsert({ key, data: value as unknown as Json }, { onConflict: "user_id,key" });
  if (error) throw error;
}

export function useDoc<K extends DocKey>(key: K) {
  const qc = useQueryClient();
  const query = useQuery(docQuery(key));
  const value = query.data ?? defaultDoc(key);

  // Apply a change to the latest copy, show it at once, then save it.
  const update = useCallback(
    (change: (draft: Docs[K]) => void) => {
      const current = qc.getQueryData<Docs[K]>(["doc", key]) ?? defaultDoc(key);
      const next = structuredClone(current);
      change(next);
      compact(key, next);
      qc.setQueryData(["doc", key], next);
      const prev = writeChains.get(key) ?? Promise.resolve();
      const run = prev
        .catch(() => {})
        .then(() => writeDoc(key, qc.getQueryData<Docs[K]>(["doc", key]) ?? next));
      writeChains.set(key, run);
      run.catch(() => {
        toast.error("Couldn't save just now. Check your connection and try again.");
        void qc.invalidateQueries({ queryKey: ["doc", key] });
      });
      return next;
    },
    [qc, key],
  );

  return { value, update, loading: query.isLoading, error: query.error };
}

// Replace several documents at once (used by the sample family and data import).
export async function replaceDocs(qc: ReturnType<typeof useQueryClient>, docs: Partial<Docs>) {
  for (const key of Object.keys(docs) as DocKey[]) {
    const v = compact(key, structuredClone(docs[key]!) as never);
    qc.setQueryData(["doc", key], v);
    await writeDoc(key, v);
  }
}
