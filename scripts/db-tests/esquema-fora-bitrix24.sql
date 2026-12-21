-- Esquema minimo para o teste da migration 20261300700000 (fora-bitrix24).
-- Simula o estado antigo: task_scores com as colunas do Bitrix e as tres
-- tabelas bitrix24_* vazias, como estavam em producao.
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;

CREATE TABLE public.task_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  task_template_id uuid,
  bitrix_task_id text,
  title text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'pending',
  source text NOT NULL DEFAULT 'internal',
  assigned_at timestamptz NOT NULL DEFAULT now(),
  deadline_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  xp_earned integer NOT NULL DEFAULT 0,
  coins_earned integer NOT NULL DEFAULT 0,
  xp_penalty integer NOT NULL DEFAULT 0,
  is_late boolean NOT NULL DEFAULT false,
  late_hours integer DEFAULT 0,
  rework_count integer NOT NULL DEFAULT 0,
  bitrix_metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Uma tarefa interna de cargo ja existente nao pode desaparecer com a limpeza.
INSERT INTO public.task_scores (user_id, title, source, xp_earned) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Relatorio semanal', 'internal', 50);

CREATE TABLE public.bitrix24_tokens (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), access_token text);
CREATE TABLE public.bitrix24_sync_mappings (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bitrix_id text);
CREATE TABLE public.bitrix24_webhook_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), processed boolean DEFAULT false, created_at timestamptz DEFAULT now());

CREATE TABLE public.rate_limit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.login_attempts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.session_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), is_active boolean NOT NULL DEFAULT false, logout_at timestamptz);
CREATE TABLE public.blocked_ips (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), is_permanent boolean NOT NULL DEFAULT false, expires_at timestamptz);
CREATE OR REPLACE FUNCTION public._require_admin() RETURNS void LANGUAGE plpgsql AS $$ BEGIN END $$;

-- Linhas antigas que a limpeza deve remover e linhas recentes que devem ficar.
INSERT INTO public.rate_limit_logs (created_at) VALUES (now() - interval '40 days'), (now());
INSERT INTO public.login_attempts (created_at) VALUES (now() - interval '40 days'), (now());
INSERT INTO public.session_logs (is_active, logout_at) VALUES (false, now() - interval '40 days'), (false, now());
INSERT INTO public.blocked_ips (is_permanent, expires_at) VALUES (false, now() - interval '10 days'), (false, now() + interval '10 days');