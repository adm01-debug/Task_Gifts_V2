-- Esquema mínimo para 20261232010000_missao_e_kudos_no_servidor.sql.
-- Só as colunas que a migration lê/escreve; nada de RLS (o teste roda como
-- superusuário e valida a LÓGICA da função, não as policies).
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table public.department_missions (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'missao',
  xp_reward integer,
  coin_reward integer);

create table public.user_mission_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  mission_id uuid not null references public.department_missions(id),
  completed_at timestamptz,
  claimed boolean default false);

create table public.kudos (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null,
  to_user_id uuid not null,
  message text not null,
  badge_id uuid,
  is_public boolean not null default true,
  created_at timestamptz not null default now());
