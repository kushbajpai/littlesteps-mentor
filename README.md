# Littlesteps Mentor

Build "LittleSteps — Your Parenting Mentor" (tagline: "Small daily actions. Strong foundations for life."). A mobile-first web app for parents of children aged 2–8 (focus 3–5), tuned for Indian families. It gives one small play-based activity a day, an AI Child Coach, school help, habits, learning plans and a private growth journal. This is a port of an existing, tested app; I will send the exact content and logic in later messages. THIS FIRST STEP: foundation only — design system, auth, database, child profile, onboarding and navigation with placeholder pages. Do not invent activities or advice content.

## Design
- Warm, calm, parent-facing (not a kids' game). Pastel palette as CSS variables with full light and dark themes:
  light: bg #fdf8f1, surface #ffffff, surface-2 #f7f1e8, ink #2a2733, ink-2 #5f5a6e, line #ebe2d5, primary #3a63a8 (white text), blue #dceafa/#2b5689, mint #d7f1e4/#22694c, peach #ffe2d1/#94461f, lavender #e9e2fa/#55429a, star #d99a00.
  dark: bg #17161f, surface #211f2b, surface-2 #1c1b25, ink #f1edf7, ink-2 #b2acc2, line #34313f, primary #8fb3ef (text #13213a), blue #1f2f45/#a9cbf2, mint #1b3a2e/#9fdcbf, peach #43291d/#ffc2a1, lavender #2d2645/#cbbcf6, star #f2c14e.
- Fonts (Google Fonts): "Baloo 2" for headings, "Mukta" for body (both support Devanagari). Body 17px, generous spacing, rounded cards (18px), large touch targets (min 44px), visible focus rings, respects prefers-reduced-motion.
- Phone: bottom nav with Today, Explore, Coach, School, More (More opens a sheet listing Habits & Yoga, Learning Plans, Growth Journey, Parent Resources, Profile & Settings, Feedback). Desktop ≥900px: left sidebar with all items. No horizontal scrolling at 320px width.
- Header shows the brand mark and a chip "Chiku · 4y 3m" (child nickname + short age) linking to Profile.
- No ads, no streak guilt, no leaderboards, no social features.

## Auth
- Sign up / sign in with email + password and with Google. Short friendly auth screen with the tagline and a one-line privacy note: "We only ask what's needed. Your family's information is private to your account."
- All app pages require sign-in.

## Database (Lovable Cloud / Supabase) — strict privacy
Create tables with Row Level Security so each parent can only ever read/write their own rows (user_id = auth.uid()) — no exceptions:
- children: id uuid pk, user_id uuid (auth user), nickname text not null (max 40), dob date null, age_months int null, age_recorded date null, interests text[] default '{}', daily_minutes int default 10 (5/10/15/30), school_stage text, language text default 'English', goals text[] default '{}', challenges text (max 500), adaptations text (max 500), reminders jsonb default '{"school":true,"weekly":true,"habits":false}', parent_name text (max 40), is_sample bool default false, created_at, updated_at.
One child per account for now (unique on user_id).
Do not store photos, recordings or school names.

## Onboarding (after first sign-in, if no child row)
Welcome screen: hero illustration (simple, friendly SVG: a child climbing small steps), title, tagline, three value points (one small activity a day; a calm coach for tricky moments; school made simpler), buttons "Set up for my child" and "Look around with a sample family" (sample = creates a child "Meera", 4 years 2 months, interests animals/art/stories, goals bedtime+confidence, is_sample=true; show a banner "You're viewing a sample family" with a "Set up for my child" button that deletes the sample and restarts onboarding).
Steps with a progress bar, Back keeps answers:
1. Child's nickname (required); age as Date of birth OR Years+Months tabs (switching tabs must keep the typed nickname); parent's name (optional).
2. Interests chips (multi): animals, vehicles, stories, numbers, music, art, sports, nature, cooking, building, pretend, science. Daily time chips: 5/10/15/30 minutes (default 10).
3. Goals chips (multi): Improve communication, Build confidence, Encourage problem-solving, Establish a bedtime routine, Ease screen-time transitions, Improve fine motor skills, Develop emotional vocabulary, Encourage independent play (ids: communication, confidence, problem-solving, bedtime, screen, fine-motor, emotions, independent-play). School stage select: Not in school yet, Playgroup, Nursery, LKG / Pre-K, UKG / KG, Grade 1, Grade 2, Grade 3. Language select: English, Hindi, Hinglish, Marathi, Tamil, Telugu, Bengali, Kannada, Gujarati, Malayalam, Punjabi.
4. Optional: current routines/challenges, accessibility/adaptations. Finish → Today.
Age helpers: age in months from dob, or age_months + months since age_recorded. Labels: "4 years 1 month" (singular/plural correct; under 2 years show months), short "4y 1m".

## Placeholder pages
Create routes and empty, nicely designed placeholder pages for: Today, Explore, Coach, School, Habits & Yoga, Learning Plans, Growth Journey, Parent Resources, Profile & Settings, Feedback. Today shows a greeting ("Good morning/afternoon/evening, {parent name}") and "{nickname} is {age}". Profile & Settings lets the parent edit every onboarding field and Save.

Use React + TypeScript + Tailwind + shadcn/ui. Keep data access in a small typed module so later features can reuse it.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://littlesteps-mentor.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/66d06b2e-48ba-4b97-9ca5-994e19ff7257).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
