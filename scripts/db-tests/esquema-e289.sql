-- Ensaio da E289: o minimo que `20261294000000_receptor_tarefas_do_kit.sql`
-- precisa para aplicar: papeis do Supabase, `auth.uid()`, perfis, papeis de
-- usuario, a base de `external_tasks` e as tabelas de economia/desafios que
-- `economy_credit` le. Vale so para o banco descartavel.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS auth;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION auth.role() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), 'anon')
$$;

GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.role() TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'user');
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL DEFAULT '',
  display_name text,
  xp integer NOT NULL DEFAULT 0,
  level integer NOT NULL DEFAULT 1,
  coins integer NOT NULL DEFAULT 0,
  quests_completed integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
     WHERE ur.user_id = _user_id AND ur.role = _role
  )
$$;

GRANT SELECT ON public.user_roles TO authenticated;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.external_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_system text NOT NULL,
  external_id text NOT NULL,
  title text,
  description text,
  category text,
  priority text,
  status text NOT NULL DEFAULT 'pending',
  xp_reward integer DEFAULT 50,
  coin_reward integer DEFAULT 25,
  xp_penalty_late integer,
  xp_penalty_rework integer,
  metadata jsonb DEFAULT '{}'::jsonb,
  user_email text NOT NULL DEFAULT '',
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  deadline_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (external_system, external_id)
);

CREATE TABLE IF NOT EXISTS public.economy_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL,
  source_id text,
  credit text NOT NULL,
  amount integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.economy_grants ADD COLUMN IF NOT EXISTS revoked_at timestamptz;
ALTER TABLE public.economy_grants ADD COLUMN IF NOT EXISTS revoke_reason text;
CREATE UNIQUE INDEX IF NOT EXISTS economy_grants_user_kind_source_credit_idx ON public.economy_grants (user_id, kind, source_id, credit);

CREATE TABLE IF NOT EXISTS public.task_penalties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  task_score_id uuid,
  penalty_type text,
  xp_deducted integer NOT NULL DEFAULT 0,
  coins_deducted integer NOT NULL DEFAULT 0,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Leituras de `economy_credit` para o combo/power-up vigente: vazias de
-- proposito, o ensaio mede o valor base.
CREATE TABLE IF NOT EXISTS public.user_combos (
  user_id uuid,
  combo_date date,
  actions_count integer DEFAULT 0,
  max_multiplier_reached numeric DEFAULT 1,
  last_action_at timestamptz,
  total_bonus_xp integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.user_power_ups (
  user_id uuid,
  multiplier numeric DEFAULT 1,
  expires_at timestamptz
);

-- ---------------------------------------------------------------------------
-- O que `20261294000000_receptor_tarefas_do_kit.sql` le em
-- `economy_reward_source`. A E289 troca `aplicar_evento_tarefa`, que e criada
-- naquela migration: para ensaiar a E289 sozinha, as tabelas de origem do
-- credito precisam existir (vazias) e os tipos que ela usa tambem.
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  xp_reward integer DEFAULT 0,
  coin_reward integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.user_achievements (
  user_id uuid,
  achievement_id uuid
);
CREATE TABLE IF NOT EXISTS public.seasonal_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  xp_reward integer DEFAULT 0,
  coin_reward integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.user_seasonal_progress (
  user_id uuid,
  challenge_id uuid
);
CREATE TABLE IF NOT EXISTS public.custom_quests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  xp_reward integer DEFAULT 0,
  coin_reward integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.quest_assignments (
  user_id uuid,
  quest_id uuid
);
CREATE TABLE IF NOT EXISTS public.department_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  xp_reward integer DEFAULT 0,
  coin_reward integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.user_mission_progress (
  user_id uuid,
  mission_id uuid
);
CREATE TABLE IF NOT EXISTS public.sales_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  xp_reward integer DEFAULT 0,
  coin_reward integer DEFAULT 0,
  bonus_percent integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.campaign_participants (
  user_id uuid,
  campaign_id uuid
);
CREATE TABLE IF NOT EXISTS public.weekly_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  xp_reward integer DEFAULT 0,
  coin_reward integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.user_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  xp_reward integer DEFAULT 0,
  coin_reward integer DEFAULT 0,
  completed boolean DEFAULT false
);
CREATE TABLE IF NOT EXISTS public.direct_duels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenger_id uuid,
  opponent_id uuid,
  winner_id uuid,
  xp_reward integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.celebrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  xp_reward integer DEFAULT 0,
  coin_reward integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  checked_in_at timestamptz
);
CREATE TABLE IF NOT EXISTS public.team_members (
  user_id uuid,
  department_id uuid
);
CREATE TABLE IF NOT EXISTS public.attendance_settings (
  department_id uuid,
  xp_punctual_checkin integer DEFAULT 15
);
CREATE TABLE IF NOT EXISTS public.kudos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_user_id uuid,
  from_user_id uuid,
  badge_id uuid
);
CREATE TABLE IF NOT EXISTS public.kudos_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  xp_value integer DEFAULT 25
);
CREATE TABLE IF NOT EXISTS public.onboarding_progress (
  user_id uuid,
  step_id uuid
);
CREATE TABLE IF NOT EXISTS public.mentorship_pairs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id uuid,
  mentee_id uuid
);
CREATE TABLE IF NOT EXISTS public.mentorship_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  xp_reward integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.mentorship_mission_progress (
  user_id uuid,
  pair_id uuid,
  mission_id uuid
);
CREATE TABLE IF NOT EXISTS public.trail_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  xp_reward integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.module_progress (
  user_id uuid,
  module_id uuid
);
CREATE TABLE IF NOT EXISTS public.learning_trails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  xp_reward integer DEFAULT 0,
  coin_reward integer DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.trail_enrollments (
  user_id uuid,
  trail_id uuid
);

CREATE OR REPLACE FUNCTION public.onboarding_step_rewards()
RETURNS TABLE (xp_reward integer, coin_reward integer)
LANGUAGE sql
AS $$
  SELECT 0::integer, 0::integer
$$;