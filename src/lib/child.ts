import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Child = Database["public"]["Tables"]["children"]["Row"];
export type ChildInput = Omit<
  Database["public"]["Tables"]["children"]["Insert"],
  "id" | "user_id" | "created_at" | "updated_at"
>;
export type Reminders = { school: boolean; weekly: boolean; habits: boolean };

/* ---------- Option lists (from product spec) ---------- */
export const INTERESTS = [
  "animals", "vehicles", "stories", "numbers", "music", "art",
  "sports", "nature", "cooking", "building", "pretend", "science",
] as const;
export const DAILY_MINUTES = [5, 10, 15, 30] as const;
export const GOALS = [
  { id: "communication", label: "Improve communication" },
  { id: "confidence", label: "Build confidence" },
  { id: "problem-solving", label: "Encourage problem-solving" },
  { id: "bedtime", label: "Establish a bedtime routine" },
  { id: "screen", label: "Ease screen-time transitions" },
  { id: "fine-motor", label: "Improve fine motor skills" },
  { id: "emotions", label: "Develop emotional vocabulary" },
  { id: "independent-play", label: "Encourage independent play" },
] as const;
export const SCHOOL_STAGES = [
  "Not in school yet", "Playgroup", "Nursery", "LKG / Pre-K",
  "UKG / KG", "Grade 1", "Grade 2", "Grade 3",
] as const;
export const LANGUAGES = [
  "English", "Hindi", "Hinglish", "Marathi", "Tamil", "Telugu",
  "Bengali", "Kannada", "Gujarati", "Malayalam", "Punjabi",
] as const;
export const DEFAULT_REMINDERS: Reminders = { school: true, weekly: true, habits: false };

/* ---------- Age helpers ---------- */
function parseDate(s: string) {
  const [y = 0, m = 1, d = 1] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function todayISO(now = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
function monthsBetween(from: Date, to: Date) {
  let m = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (to.getDate() < from.getDate()) m -= 1;
  return Math.max(0, m);
}
export function ageInMonths(
  c: Pick<Child, "dob" | "age_months" | "age_recorded">,
  now = new Date(),
): number | null {
  if (c.dob) return monthsBetween(parseDate(c.dob), now);
  if (c.age_months != null) {
    const extra = c.age_recorded ? monthsBetween(parseDate(c.age_recorded), now) : 0;
    return c.age_months + extra;
  }
  return null;
}
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
export function ageLabel(months: number | null) {
  if (months == null) return "";
  if (months < 24) return plural(months, "month");
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${plural(y, "year")} ${plural(m, "month")}` : plural(y, "year");
}
export function ageShort(months: number | null) {
  if (months == null) return "";
  if (months < 24) return `${months}m`;
  const y = Math.floor(months / 12), m = months % 12;
  return m ? `${y}y ${m}m` : `${y}y`;
}

export function readReminders(v: unknown): Reminders {
  const o = (v && typeof v === "object" ? v : {}) as Partial<Reminders>;
  return {
    school: o.school ?? DEFAULT_REMINDERS.school,
    weekly: o.weekly ?? DEFAULT_REMINDERS.weekly,
    habits: o.habits ?? DEFAULT_REMINDERS.habits,
  };
}

/* ---------- Data access (RLS restricts every query to the signed-in parent) ---------- */
export const childQuery = queryOptions({
  queryKey: ["child"],
  queryFn: async (): Promise<Child | null> => {
    const { data, error } = await supabase.from("children").select("*").maybeSingle();
    if (error) throw error;
    return data;
  },
});

export async function createChild(input: ChildInput) {
  const { data, error } = await supabase.from("children").insert(input).select("*").single();
  if (error) throw error;
  return data;
}

export async function updateChild(id: string, input: Partial<ChildInput>) {
  const { data, error } = await supabase
    .from("children").update(input).eq("id", id).select("*").single();
  if (error) throw error;
  return data;
}

export async function deleteChild(id: string) {
  const { error } = await supabase.from("children").delete().eq("id", id);
  if (error) throw error;
}

export function createSampleChild() {
  return createChild({
    nickname: "Meera",
    age_months: 50,
    age_recorded: todayISO(),
    interests: ["animals", "art", "stories"],
    goals: ["bedtime", "confidence"],
    daily_minutes: 10,
    language: "English",
    is_sample: true,
  });
}

/* ---------- Editable draft shared by onboarding and profile ---------- */
export type ChildDraft = {
  nickname: string;
  parent_name: string;
  ageMode: "dob" | "ym";
  dob: string;
  years: number;
  months: number;
  interests: string[];
  daily_minutes: number;
  goals: string[];
  school_stage: string;
  language: string;
  challenges: string;
  adaptations: string;
  reminders: Reminders;
};

export const emptyDraft = (): ChildDraft => ({
  nickname: "", parent_name: "", ageMode: "dob", dob: "", years: 4, months: 0,
  interests: [], daily_minutes: 10, goals: [], school_stage: SCHOOL_STAGES[0],
  language: "English", challenges: "", adaptations: "", reminders: { ...DEFAULT_REMINDERS },
});

export function childToDraft(c: Child): ChildDraft {
  const m = ageInMonths(c) ?? 48;
  return {
    nickname: c.nickname, parent_name: c.parent_name ?? "",
    ageMode: c.dob ? "dob" : "ym", dob: c.dob ?? "",
    years: Math.floor(m / 12), months: m % 12,
    interests: c.interests ?? [], daily_minutes: c.daily_minutes,
    goals: c.goals ?? [], school_stage: c.school_stage ?? SCHOOL_STAGES[0],
    language: c.language, challenges: c.challenges ?? "", adaptations: c.adaptations ?? "",
    reminders: readReminders(c.reminders),
  };
}

export function draftError(d: ChildDraft): string | null {
  const n = d.nickname.trim();
  if (!n) return "Please add your child's nickname.";
  if (n.length > 40) return "Nickname can be up to 40 characters.";
  if (d.parent_name.trim().length > 40) return "Your name can be up to 40 characters.";
  if (d.ageMode === "dob" && !d.dob) return "Please add your child's date of birth.";
  if (d.ageMode === "dob" && d.dob > todayISO()) return "Date of birth can't be in the future.";
  if (d.challenges.length > 500 || d.adaptations.length > 500) return "Notes can be up to 500 characters.";
  return null;
}

export function draftToInput(d: ChildDraft): ChildInput {
  const age =
    d.ageMode === "dob"
      ? { dob: d.dob || null, age_months: null, age_recorded: null }
      : { dob: null, age_months: d.years * 12 + d.months, age_recorded: todayISO() };
  return {
    nickname: d.nickname.trim(),
    parent_name: d.parent_name.trim() || null,
    ...age,
    interests: d.interests,
    daily_minutes: d.daily_minutes,
    goals: d.goals,
    school_stage: d.school_stage,
    language: d.language,
    challenges: d.challenges.trim() || null,
    adaptations: d.adaptations.trim() || null,
    reminders: d.reminders,
  };
}
