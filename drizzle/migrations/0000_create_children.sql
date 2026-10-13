CREATE TABLE public.children (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE DEFAULT auth.uid(),
  nickname text NOT NULL CHECK (char_length(nickname) BETWEEN 1 AND 40),
  dob date,
  age_months int CHECK (age_months IS NULL OR age_months BETWEEN 0 AND 240),
  age_recorded date,
  interests text[] NOT NULL DEFAULT '{}',
  daily_minutes int NOT NULL DEFAULT 10 CHECK (daily_minutes IN (5,10,15,30)),
  school_stage text,
  language text NOT NULL DEFAULT 'English',
  goals text[] NOT NULL DEFAULT '{}',
  challenges text CHECK (challenges IS NULL OR char_length(challenges) <= 500),
  adaptations text CHECK (adaptations IS NULL OR char_length(adaptations) <= 500),
  reminders jsonb NOT NULL DEFAULT '{"school":true,"weekly":true,"habits":false}'::jsonb,
  parent_name text CHECK (parent_name IS NULL OR char_length(parent_name) <= 40),
  is_sample boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.children TO authenticated;
GRANT ALL ON public.children TO service_role;
ALTER TABLE public.children ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own select" ON public.children FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own insert" ON public.children FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own update" ON public.children FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own delete" ON public.children FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER children_updated_at BEFORE UPDATE ON public.children FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();