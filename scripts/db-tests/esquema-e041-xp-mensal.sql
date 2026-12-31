-- Esquema minimo para a E041 (XP do mes por economy_grants, dia de Brasilia
-- e painel de quiz do gestor). Nasce do esquema da E513 mais as tabelas e
-- funcoes que so o teste da E041 usa.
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

-- papeis por "usuario: papel" na config request.jwt.claim.roles (padrao: admin)
create or replace function public.has_role(_user_id uuid, _role text)
returns boolean language sql stable as $$
  select exists (
    select 1
    from regexp_split_to_table(coalesce(current_setting('request.jwt.claim.roles', true), 'admin'), ',') as par
    where split_part(par, ':', 1)::uuid = _user_id
      and split_part(par, ':', 2) = _role)
$$;

create or replace function public._require_admin() returns void
language plpgsql stable as $$ begin return; end $$;

create or replace function public._require_manager_or_admin() returns void
language plpgsql stable security definer
set search_path = public
as $$
begin
  if current_setting('request.jwt.claim.role', true) = 'service_role' then
    return;
  end if;
  if auth.uid() is null
     or not (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'manager')) then
    raise exception 'insufficient_privilege' using errcode = '42501';
  end if;
end $$;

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


-- E041: XP do mes vem de economy_grants; o dia e o de Brasilia.
create table public.economy_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  kind text not null,
  source_id text not null,
  credit text not null check (credit in ('xp','coins')),
  amount integer not null check (amount >= 0),
  created_at timestamptz not null default now());

create table public.trail_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  trail_id uuid,
  started_at timestamptz not null default now(),
  completed_at timestamptz);


create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_type text not null default 'magic_cards',
  question text not null,
  category text,
  is_active boolean not null default true);

create table public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  question_id uuid not null references public.quiz_questions(id),
  is_correct boolean not null,
  time_spent_ms integer default 0,
  created_at timestamptz not null default now());
