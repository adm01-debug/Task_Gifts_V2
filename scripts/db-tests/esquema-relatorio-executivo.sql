-- Esquema minimo para a E513 (relatorio sem formula ficticia):
-- get_department_metrics() e get_monthly_trends() leem departments,
-- team_members, profiles, attendance_records e trail_enrollments.
-- Os papeis vem antes: a migration revoga/granta para eles.
create role anon;
create role authenticated;
create role service_role;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create or replace function public.has_role(_user_id uuid, _role text)
returns boolean language sql stable as $$ select true $$;

create or replace function public._require_admin() returns void
language plpgsql stable as $$ begin return; end $$;

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  color text default '#6366f1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  department_id uuid not null references public.departments(id),
  is_manager boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (user_id, department_id));

create table public.profiles (
  id uuid primary key,
  level integer not null default 1,
  xp integer not null default 0,
  quests_completed integer not null default 0,
  department_id uuid,
  created_at timestamptz not null default now());

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  check_in timestamptz not null default now(),
  check_out timestamptz,
  is_punctual boolean not null default true);

create table public.trail_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  trail_id uuid,
  started_at timestamptz not null default now(),
  completed_at timestamptz);
