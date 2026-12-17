-- Esquema minimo para 20261255000000_campanha_e_mentoria_no_servidor.sql.
-- Só o que as RPCs tocam, mais roles reais (anon/authenticated) para provar que
-- a escrita direta nas tabelas de fato foi fechada de verdade.
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
END $$;
GRANT USAGE ON SCHEMA public TO anon, authenticated;

CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'user');

CREATE TABLE public.user_roles (
  user_id uuid NOT NULL,
  role public.app_role NOT NULL
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

CREATE TABLE public.sales_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid,
  name text NOT NULL DEFAULT 'campanha',
  target_global numeric DEFAULT 0,
  target_individual_default numeric DEFAULT 0,
  progress_global numeric DEFAULT 0,
  split_rule jsonb,
  xp_reward integer DEFAULT 0,
  coin_reward integer DEFAULT 0,
  status text DEFAULT 'active');

CREATE TABLE public.campaign_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.sales_campaigns(id),
  user_id uuid NOT NULL,
  target_adjusted numeric DEFAULT 0,
  progress numeric DEFAULT 0,
  progress_percent numeric DEFAULT 0,
  accepted_at timestamptz,
  declined_at timestamptz,
  completed_at timestamptz,
  xp_earned integer DEFAULT 0,
  coins_earned integer DEFAULT 0,
  rank_position integer,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (campaign_id, user_id));

CREATE TABLE public.campaign_progress_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.sales_campaigns(id),
  user_id uuid NOT NULL,
  delta numeric,
  previous_value numeric,
  new_value numeric,
  source text,
  reference_id uuid,
  note text);

CREATE TABLE public.team_members (
  user_id uuid,
  department_id uuid);

CREATE TABLE public.profiles_public (
  id uuid PRIMARY KEY);

CREATE TABLE public.mentorship_pairs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id uuid NOT NULL,
  apprentice_id uuid NOT NULL,
  status text DEFAULT 'active',
  total_xp_earned integer DEFAULT 0,
  total_missions_completed integer DEFAULT 0);

CREATE TABLE public.mentorship_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'missao',
  xp_reward integer DEFAULT 0,
  coin_reward integer DEFAULT 0,
  mission_type text DEFAULT 'collaborative');

CREATE TABLE public.mentorship_mission_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pair_id uuid NOT NULL REFERENCES public.mentorship_pairs(id),
  mission_id uuid NOT NULL REFERENCES public.mentorship_missions(id),
  completed_by_mentor boolean DEFAULT false,
  completed_by_apprentice boolean DEFAULT false,
  mentor_completed_at timestamptz,
  apprentice_completed_at timestamptz,
  rewards_claimed boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (pair_id, mission_id));

-- Copia fiel do calculo de percentual/ranking/global que ja roda em producao.
CREATE OR REPLACE FUNCTION public.recalc_campaign_progress_impl(_campaign_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _total NUMERIC(14,2);
BEGIN
  UPDATE public.campaign_participants cp
     SET progress_percent = CASE WHEN target_adjusted > 0 THEN LEAST(100, ROUND((progress / target_adjusted) * 100, 2)) ELSE 0 END,
         completed_at = CASE WHEN progress >= target_adjusted AND target_adjusted > 0 AND completed_at IS NULL THEN now() ELSE completed_at END
   WHERE cp.campaign_id = _campaign_id;
  SELECT COALESCE(SUM(progress), 0) INTO _total FROM public.campaign_participants WHERE campaign_id = _campaign_id;
  UPDATE public.sales_campaigns SET progress_global = _total WHERE id = _campaign_id;
  WITH ranked AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY progress DESC, updated_at ASC) AS pos
      FROM public.campaign_participants
     WHERE campaign_id = _campaign_id AND accepted_at IS NOT NULL)
  UPDATE public.campaign_participants cp SET rank_position = r.pos FROM ranked r WHERE cp.id = r.id;
  PERFORM public.recalc_campaign_teams(_campaign_id);
END $$;

CREATE OR REPLACE FUNCTION public.recalc_campaign_teams(_campaign_id uuid)
RETURNS void LANGUAGE plpgsql AS $$ BEGIN END $$;

-- Stub do credito: usa a propria `economy_reward_source` da migracao, entao o
-- valor conferido no teste e o que o servidor pagaria de verdade.
CREATE TABLE public.test_credits (
  user_id uuid, kind text, source_id text, credit text, amount integer, at timestamptz DEFAULT now());
CREATE OR REPLACE FUNCTION public.economy_credit(
  p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer DEFAULT 0)
RETURNS TABLE (id uuid, xp integer, level integer, coins integer, amount integer, already boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_owner uuid; v_amount integer;
BEGIN
  SELECT s.owner_id,
         CASE WHEN p_credit = 'xp' THEN s.xp_amount ELSE s.coin_amount END
    INTO v_owner, v_amount
    FROM public.economy_reward_source(p_kind, p_source_id) s;

  IF v_owner IS NULL OR v_owner <> p_user_id OR COALESCE(v_amount, 0) <= 0 THEN
    RETURN QUERY SELECT p_user_id, 0, 1, 0, 0, TRUE;
    RETURN;
  END IF;

  INSERT INTO public.test_credits (user_id, kind, source_id, credit, amount)
  VALUES (p_user_id, p_kind, p_source_id, p_credit, v_amount);

  RETURN QUERY SELECT p_user_id, 0, 1, 0, v_amount, FALSE;
END $$;

-- Leitura que em producao o cliente ja tem (campanhas, duplas e a auditoria do teste).
GRANT SELECT ON public.sales_campaigns, public.mentorship_pairs, public.test_credits TO authenticated;