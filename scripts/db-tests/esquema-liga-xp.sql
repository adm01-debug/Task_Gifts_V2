-- Esquema minimo para provar 20261242000000_liga_xp_semanal_no_servidor.sql
-- em Postgres descartavel: ligas, user_leagues, economy_grants, auth.uid() e
-- has_role().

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

create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier integer not null,
  min_xp_weekly integer not null default 0,
  promotion_slots integer not null default 10,
  demotion_slots integer not null default 10);

create table public.user_leagues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  league_id uuid not null references public.leagues(id),
  week_start date not null default date_trunc('week', current_date)::date,
  weekly_xp integer not null default 0,
  rank_in_league integer,
  created_at timestamptz not null default now());

create table public.economy_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  kind text not null,
  source_id text not null,
  credit text not null,
  amount integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, kind, source_id, credit));

insert into public.leagues (name, tier) values ('Bronze', 1), ('Prata', 2);
