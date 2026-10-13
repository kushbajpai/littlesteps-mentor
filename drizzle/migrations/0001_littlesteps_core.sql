-- LittleSteps core data. Written to be safe to run more than once.

-- Delete a parent's child profile when their account is deleted.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'children_user_id_fkey') THEN
    ALTER TABLE public.children ADD CONSTRAINT children_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Each parent's app data as JSON documents (journal, habits, plans, school, coach),
-- the same shape as the tested claude.ai version so its logic carries over unchanged.
CREATE TABLE IF NOT EXISTS public.user_docs (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  key text NOT NULL CHECK (key IN ('journal', 'habits', 'plans', 'school', 'coach')),
  data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(data) = 'object' AND pg_column_size(data) <= 262144),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_docs TO authenticated;
GRANT ALL ON public.user_docs TO service_role;
ALTER TABLE public.user_docs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own select" ON public.user_docs;
DROP POLICY IF EXISTS "own insert" ON public.user_docs;
DROP POLICY IF EXISTS "own update" ON public.user_docs;
DROP POLICY IF EXISTS "own delete" ON public.user_docs;
CREATE POLICY "own select" ON public.user_docs FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own insert" ON public.user_docs FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own update" ON public.user_docs FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own delete" ON public.user_docs FOR DELETE TO authenticated USING (user_id = auth.uid());
DROP TRIGGER IF EXISTS user_docs_updated_at ON public.user_docs;
CREATE TRIGGER user_docs_updated_at BEFORE UPDATE ON public.user_docs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Roles (the app owner is 'admin'). Kept in their own table so nobody can grant themselves a role.
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own select" ON public.user_roles;
CREATE POLICY "own select" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

-- Name and email from sign-in, shown only to the owner next to feedback.
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own select" ON public.profiles;
DROP POLICY IF EXISTS "admin select" ON public.profiles;
CREATE POLICY "own select" ON public.profiles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "admin select" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Creates the profile for every new account, and makes the app owner's account the admin.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name, email)
  VALUES (NEW.id, NULLIF(COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'), ''), NEW.email)
  ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email, display_name = COALESCE(EXCLUDED.display_name, public.profiles.display_name);
  IF lower(NEW.email) = 'hellokushbajpai@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT OR UPDATE OF email, raw_user_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Accounts created before this migration.
INSERT INTO public.profiles (user_id, display_name, email)
SELECT id, NULLIF(COALESCE(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name'), ''), email FROM auth.users
ON CONFLICT (user_id) DO NOTHING;
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE lower(email) = 'hellokushbajpai@gmail.com'
ON CONFLICT DO NOTHING;

-- Feedback: one entry per parent. Parents see only their own; the owner sees all.
CREATE TABLE IF NOT EXISTS public.feedback (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  overall int NOT NULL CHECK (overall BETWEEN 1 AND 5),
  parts jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(parts) = 'object'),
  comment text NOT NULL DEFAULT '' CHECK (char_length(comment) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.feedback TO authenticated;
GRANT ALL ON public.feedback TO service_role;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own select" ON public.feedback;
DROP POLICY IF EXISTS "own insert" ON public.feedback;
DROP POLICY IF EXISTS "own update" ON public.feedback;
DROP POLICY IF EXISTS "own delete" ON public.feedback;
DROP POLICY IF EXISTS "admin select" ON public.feedback;
CREATE POLICY "own select" ON public.feedback FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own insert" ON public.feedback FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own update" ON public.feedback FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own delete" ON public.feedback FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "admin select" ON public.feedback FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP TRIGGER IF EXISTS feedback_updated_at ON public.feedback;
CREATE TRIGGER feedback_updated_at BEFORE UPDATE ON public.feedback FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Daily AI question counter. Parents can read theirs but only use_ai_quota() changes it.
CREATE TABLE IF NOT EXISTS public.ai_usage (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL,
  count int NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
GRANT SELECT ON public.ai_usage TO authenticated;
GRANT ALL ON public.ai_usage TO service_role;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own select" ON public.ai_usage;
CREATE POLICY "own select" ON public.ai_usage FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Counts one AI request for the signed-in parent; false once today's limit (40) is used up.
CREATE OR REPLACE FUNCTION public.use_ai_quota()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE used int;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  INSERT INTO public.ai_usage (user_id, day, count) VALUES (auth.uid(), current_date, 1)
  ON CONFLICT (user_id, day) DO UPDATE SET count = public.ai_usage.count + 1
  RETURNING count INTO used;
  RETURN used <= 40;
END $$;
REVOKE ALL ON FUNCTION public.use_ai_quota() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.use_ai_quota() TO authenticated;

-- "Delete everything": removes all of the signed-in parent's data but keeps the account.
CREATE OR REPLACE FUNCTION public.delete_my_data()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN; END IF;
  DELETE FROM public.user_docs WHERE user_id = auth.uid();
  DELETE FROM public.feedback WHERE user_id = auth.uid();
  DELETE FROM public.ai_usage WHERE user_id = auth.uid();
  DELETE FROM public.children WHERE user_id = auth.uid();
END $$;
REVOKE ALL ON FUNCTION public.delete_my_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_data() TO authenticated;
