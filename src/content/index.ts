// Curated content, copied verbatim from the tested LittleSteps library. Never edit the JSON by hand
// without an editorial review; the engine's validateContent() checks every activity.
import activitiesJson from "./activities.json";
import libraryJson from "./library.json";
import guidesJson from "./guides.json";

export type CategoryColor = "blue" | "mint" | "peach" | "lavender";
export type Category = {
  id: string;
  name: string;
  short: string;
  color: CategoryColor;
  blurb: string;
};

export type Activity = {
  id: string;
  title: string;
  category: string;
  ageMin: number; // months
  ageMax: number; // months
  duration: number; // minutes
  difficulty: 1 | 2 | 3;
  interests: string[];
  tags: string[];
  culture: string[];
  objective: string;
  why: string;
  materials: string[];
  steps: string[];
  say: string[];
  learn: string;
  easier: string;
  harder: string;
  adapt: string;
  reflection: string;
  safety: string;
  followUp: string;
  published: boolean;
};

export type DailyTheme = { category: string | null; label: string };
export type HabitDef = {
  id: string;
  name: string;
  when: string;
  steps: string[];
  on: boolean;
  custom?: boolean;
};
export type PlanGoal = { id: string; name: string; tags: string[]; categories: string[] };
export type CoachScenario = { label: string; prompt: string };
export type CoachFallback = { keys: string[]; title: string; body: string };
export type Resource = { id: string; title: string; body: string[] };

type RawActivity = Omit<Activity, "published"> & { published?: boolean };

// Every activity in the library is published unless it says otherwise.
const withPublished = (a: RawActivity): Activity => ({ ...a, published: a.published !== false });

export const CATEGORIES = activitiesJson.categories as Category[];
export const ACTIVITIES: Activity[] = (activitiesJson.activities as RawActivity[]).map(
  withPublished,
);
export const FALLBACK_ACTIVITY: Activity = withPublished(activitiesJson.fallback as RawActivity);

export const DAILY_THEMES = libraryJson.dailyThemes as DailyTheme[];
export const DEFAULT_HABITS = libraryJson.defaultHabits as HabitDef[];
export const PLAN_GOALS = libraryJson.planGoals as PlanGoal[];
export const COACH_SCENARIOS = libraryJson.coachScenarios as CoachScenario[];
export const COACH_FALLBACKS = libraryJson.coachFallbacks as CoachFallback[];
export const COACH_GENERIC_FALLBACK = libraryJson.coachGenericFallback as {
  title: string;
  body: string;
};
export const RESOURCES = libraryJson.resources as Resource[];

export const CONFIG = {
  productName: "LittleSteps",
  productSubtitle: "Your Parenting Mentor",
  tagline: "Small daily actions. Strong foundations for life.",
  emergency: [
    { label: "Emergency (police, fire, ambulance)", number: "112" },
    { label: "Child helpline (CHILDLINE)", number: "1098" },
    { label: "Tele-MANAS mental health support", number: "14416" },
  ],
  maxCoachTurns: 16,
} as const;

export const categoryById = (id: string): Category =>
  CATEGORIES.find((c) => c.id === id) ?? { id, name: id, short: id, color: "blue", blurb: "" };

export const activityById = (id: string): Activity | undefined =>
  ACTIVITIES.find((a) => a.id === id) ??
  (id === FALLBACK_ACTIVITY.id ? FALLBACK_ACTIVITY : undefined);

// Play guides (what to set up, the exact words to start with, what to do and say at each step,
// what to try if the child loses interest, how to finish). {name} becomes the child's nickname.
export type PlayGuideStep = { do: string; say: string; tip: string };
export type PlayGuide = {
  setup: string;
  invite: string;
  steps: PlayGuideStep[];
  stuck: string;
  wrap: string;
};
export const GUIDES = guidesJson as Record<string, PlayGuide>;
