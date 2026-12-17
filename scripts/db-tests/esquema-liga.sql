-- Esquema minimo para provar 20261237070000_fechamento_semanal_de_ligas.sql
-- em Postgres descartavel: as tabelas de liga, auth.uid(), has_role() e o stub
-- de cron.schedule (nao existe fora do Supabase).

create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create type public.app_role as enum ('admin', 'moderator', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create schema if not exists cron;
create or replace function cron.schedule(job_name text, schedule text, command text)
returns bigint language sql as $$ select 1::bigint $$;

create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier integer not null unique check (tier >= 1 and tier <= 6),
  icon text not null default 'x',
  color text not null default '#000',
  min_xp_weekly integer not null default 0,
  promotion_slots integer not null default 10,
  demotion_slots integer not null default 10,
  xp_bonus_percent integer not null default 0,
  created_at timestamptz not null default now());

create table public.user_leagues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  league_id uuid not null references public.leagues(id),
  week_start date not null default date_trunc('week', current_date)::date,
  weekly_xp integer not null default 0,
  rank_in_league integer,
  promoted_at timestamptz,
  demoted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());

create table public.league_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  from_league_id uuid references public.leagues(id),
  to_league_id uuid not null references public.leagues(id),
  change_type text not null check (change_type in ('promotion', 'demotion', 'initial')),
  weekly_xp integer not null default 0,
  week_date date not null,
  created_at timestamptz not null default now());
