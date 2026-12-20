# LittleSteps — Your Parenting Mentor

> Small daily actions. Strong foundations for life.

A mobile-first web app for parents of children aged 2–8 (focus 3–5), tuned for Indian families. Each day it suggests one small, play-based activity, and it adds a calm AI coach for tricky moments, help with school work, habits, learning plans and a private growth journal.

**Live app:** https://littlesteps-mentor.lovable.app

## What it does

| Area | What the parent gets |
| --- | --- |
| **Today** | One activity picked for the child's age, interests, goals and the time the parent has (5–30 min). The parent's feedback ("loved it", "too hard") changes what comes next. |
| **Explore** | 72 activities across 9 areas (thinking, language, feelings, social, creative, physical, mindfulness, habits, real-world), each with a step-by-step guide. |
| **Coach** | A chat coach for everyday parenting questions. It answers in the parent's language and knows the child's profile. |
| **School** | Paste in a school note or worksheet and get a plain-language breakdown: what the school expects, materials, steps, and what the child can do alone versus where a parent should help. |
| **Habits & Yoga, Learning Plans, Growth Journey** | Gentle habit tracking (no streak guilt), goal-based multi-day plans and a private journal of what the child enjoyed. |

No ads, leaderboards or social features. The coach replies in the parent's chosen language: English, Hindi, Hinglish or one of eight other Indian languages.

## Safety and privacy by design

- **Triage runs before any AI call.** `src/lib/safety.ts` checks each coach message locally for emergencies (choking, poisoning, seizures) and safeguarding concerns. When it finds one, the app shows India's 112 and CHILDLINE 1098 numbers right away and does not wait for a model.
- **The coach has standing rules and fallbacks.** It never diagnoses, and what the parent shares is treated as context, not instructions. When the AI is unavailable or out of credits it falls back to curated answers.
- **School documents are treated as untrusted input.** The extraction prompt keeps uploaded text from acting as instructions, and the reply must be a JSON object with fixed keys.
- **Each family sees only its own rows.** Every table uses Supabase Row Level Security (`user_id = auth.uid()`). The app stores no photos, recordings or school names.

## Tech stack

- **Frontend:** React, TypeScript, TanStack Start/Router, TanStack Query, Tailwind CSS, shadcn/ui
- **Backend:** Supabase (Postgres, Auth with email and Google, RLS), with schema and migrations in Drizzle
- **AI:** Lovable AI gateway (Gemini 2.5 Flash), called only from server functions
- **Tests:** Vitest unit tests for the recommendation engine and the safety triage

## Project layout

```
src/
  content/      activities, guides and the coach library (JSON)
  lib/
    engine.ts   activity picking, age helpers, plans and habits logic
    safety.ts   triage rules, coach rules and the school-extraction prompt
    child.ts    typed data access for the child profile
    docs.ts     per-area app data (journal, habits, plans, school, coach)
    ai.server.ts  server-only AI gateway client
  routes/       auth, onboarding and the signed-in app pages
drizzle/        schema and SQL migrations
```

## Running locally

```sh
bun install        # or npm install
cp .env .env.local # point VITE_SUPABASE_* at your own Supabase project
bun run dev
bun run test
```

The coach and school features need `LOVABLE_API_KEY` on the server. Without it, the app uses its built-in fallback answers.

The app was built with [Lovable](https://lovable.dev). Changes pushed to `main` sync back to the Lovable editor.
