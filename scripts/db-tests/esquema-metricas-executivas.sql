-- Esquema minimo para o teste da E513 (horas de treino reais):
-- get_executive_metrics() le profiles, attendance_records, kudos,
-- trail_enrollments, module_progress e trail_modules.
-- Os papeis vem antes: a migration revoga/granta para eles.
create role anon;
create role authenticated;
create role service_role;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table auth.users (id uuid primary key, email text);

create or replace function public.has_role(_user_id uuid, _role text)
returns boolean language sql stable as $$ select true $$;

-- Nasce na migration 20260711194726; aqui entra a versao simples (o teste roda
-- como superusuario, entao basta nao levantar excecao).
create or replace function public._require_admin() returns void
language plpgsql stable as $$ begin return; end $$;

create table public.profiles (
  id uuid primary key references auth.users(id),
  level integer not null default 1,
  xp integer not null default 0,
  quests_completed integer not null default 0,
  department_id uuid);

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  check_in timestamptz not null default now(),
  check_out timestamptz,
  is_punctual boolean not null default true);

create table public.kudos (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid,
  to_user_id uuid,
  message text);

create table public.learning_trails (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'trilha');

create table public.trail_modules (
  id uuid primary key default gen_random_uuid(),
  trail_id uuid not null references public.learning_trails(id),
  title text not null default 'modulo',
  duration_minutes integer);

create table public.trail_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  trail_id uuid not null references public.learning_trails(id),
  completed_at timestamptz);

create table public.module_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  module_id uuid not null references public.trail_modules(id),
  completed_at timestamptz);
