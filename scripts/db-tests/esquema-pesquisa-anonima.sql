-- Esquema minimo das pesquisas rapidas: colunas, grants e policies como em producao.
DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $f$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $f$;
GRANT USAGE ON SCHEMA auth, public TO authenticated, anon;

CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'employee');
CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS
  $f$ SELECT EXISTS (SELECT 1 FROM user_roles WHERE user_id = _user_id AND role = _role) $f$;

CREATE TABLE public.pulse_surveys (
  id uuid PRIMARY KEY, title text NOT NULL, is_anonymous boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'active');
CREATE TABLE public.pulse_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id uuid NOT NULL REFERENCES public.pulse_surveys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL, answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pulse_surveys, public.pulse_responses TO authenticated;
ALTER TABLE public.pulse_surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulse_responses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Managers can manage surveys" ON public.pulse_surveys FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));
CREATE POLICY "Users can view active surveys for their department" ON public.pulse_surveys
  FOR SELECT USING (status = 'active');
CREATE POLICY "Managers can view anonymous aggregated responses" ON public.pulse_responses FOR SELECT
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));
CREATE POLICY "Users can submit responses" ON public.pulse_responses FOR INSERT
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can view own responses" ON public.pulse_responses FOR SELECT
  USING (user_id = auth.uid());
