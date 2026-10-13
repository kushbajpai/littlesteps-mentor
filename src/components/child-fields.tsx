import type { ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  DAILY_MINUTES, GOALS, INTERESTS, LANGUAGES, SCHOOL_STAGES, todayISO, type ChildDraft,
} from "@/lib/child";

type Props = { draft: ChildDraft; set: (patch: Partial<ChildDraft>) => void };

export function Field({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block font-semibold">{label}</label>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      {children}
    </div>
  );
}

function toggle(list: string[], v: string) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export function BasicsFields({ draft, set }: Props) {
  return (
    <div className="space-y-6">
      <Field label="Child's nickname" htmlFor="nickname" hint="What you call them at home.">
        <input id="nickname" className="field" maxLength={40} required value={draft.nickname}
          onChange={(e) => set({ nickname: e.target.value })} autoComplete="off" />
      </Field>
      <Field label="Age">
        <Tabs value={draft.ageMode} onValueChange={(v) => set({ ageMode: v as ChildDraft["ageMode"] })}>
          <TabsList className="grid h-auto w-full grid-cols-2 rounded-full bg-secondary p-1">
            <TabsTrigger value="dob" className="min-h-10 rounded-full">Date of birth</TabsTrigger>
            <TabsTrigger value="ym" className="min-h-10 rounded-full">Years + months</TabsTrigger>
          </TabsList>
          <TabsContent value="dob" className="pt-3">
            <input type="date" aria-label="Date of birth" className="field" max={todayISO()} value={draft.dob}
              onChange={(e) => set({ dob: e.target.value })} />
          </TabsContent>
          <TabsContent value="ym" className="grid grid-cols-2 gap-3 pt-3">
            <select aria-label="Years" className="field" value={draft.years}
              onChange={(e) => set({ years: Number(e.target.value) })}>
              {Array.from({ length: 13 }, (_, i) => <option key={i} value={i}>{i} {i === 1 ? "year" : "years"}</option>)}
            </select>
            <select aria-label="Months" className="field" value={draft.months}
              onChange={(e) => set({ months: Number(e.target.value) })}>
              {Array.from({ length: 12 }, (_, i) => <option key={i} value={i}>{i} {i === 1 ? "month" : "months"}</option>)}
            </select>
          </TabsContent>
        </Tabs>
      </Field>
      <Field label="Your name (optional)" htmlFor="parent">
        <input id="parent" className="field" maxLength={40} value={draft.parent_name}
          onChange={(e) => set({ parent_name: e.target.value })} autoComplete="given-name" />
      </Field>
    </div>
  );
}

export function InterestFields({ draft, set }: Props) {
  return (
    <div className="space-y-6">
      <Field label="What does your child enjoy?" hint="Pick as many as you like.">
        <div className="flex flex-wrap gap-2">
          {INTERESTS.map((i) => (
            <button key={i} type="button" className="chip capitalize" aria-pressed={draft.interests.includes(i)}
              onClick={() => set({ interests: toggle(draft.interests, i) })}>{i}</button>
          ))}
        </div>
      </Field>
      <Field label="Time you have each day">
        <div className="flex flex-wrap gap-2">
          {DAILY_MINUTES.map((m) => (
            <button key={m} type="button" className="chip" aria-pressed={draft.daily_minutes === m}
              onClick={() => set({ daily_minutes: m })}>{m} minutes</button>
          ))}
        </div>
      </Field>
    </div>
  );
}

export function GoalFields({ draft, set }: Props) {
  return (
    <div className="space-y-6">
      <Field label="What would you like to focus on?" hint="Pick any that matter to you right now.">
        <div className="flex flex-wrap gap-2">
          {GOALS.map((g) => (
            <button key={g.id} type="button" className="chip" aria-pressed={draft.goals.includes(g.id)}
              onClick={() => set({ goals: toggle(draft.goals, g.id) })}>{g.label}</button>
          ))}
        </div>
      </Field>
      <Field label="School stage" htmlFor="stage">
        <select id="stage" className="field" value={draft.school_stage} onChange={(e) => set({ school_stage: e.target.value })}>
          {SCHOOL_STAGES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </Field>
      <Field label="Preferred language" htmlFor="lang">
        <select id="lang" className="field" value={draft.language} onChange={(e) => set({ language: e.target.value })}>
          {LANGUAGES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </Field>
    </div>
  );
}

export function NotesFields({ draft, set }: Props) {
  return (
    <div className="space-y-6">
      <Field label="Current routines or challenges (optional)" htmlFor="ch" hint={`${draft.challenges.length}/500`}>
        <textarea id="ch" className="field min-h-28" maxLength={500} value={draft.challenges}
          onChange={(e) => set({ challenges: e.target.value })} />
      </Field>
      <Field label="Accessibility needs or adaptations (optional)" htmlFor="ad" hint={`${draft.adaptations.length}/500`}>
        <textarea id="ad" className="field min-h-28" maxLength={500} value={draft.adaptations}
          onChange={(e) => set({ adaptations: e.target.value })} />
      </Field>
    </div>
  );
}
