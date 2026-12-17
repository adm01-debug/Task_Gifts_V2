-- Esquema mínimo para 20261232020000_ponto_unico_por_dia.sql e
-- 20261232030000_progresso_de_trilha_no_servidor.sql.
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  check_in timestamptz not null default now(),
  check_out timestamptz);

create table public.learning_trails (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'trilha');

create table public.trail_modules (
  id uuid primary key default gen_random_uuid(),
  trail_id uuid not null references public.learning_trails(id),
  title text not null default 'modulo');

create table public.trail_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  trail_id uuid not null references public.learning_trails(id),
  progress_percent integer not null default 0,
  completed_at timestamptz,
  unique (user_id, trail_id));

create table public.module_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  module_id uuid not null references public.trail_modules(id),
  completed_at timestamptz);
