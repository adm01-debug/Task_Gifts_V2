-- Esquema mínimo para 20261232040000_ponto_decidido_no_servidor.sql (o mesmo
-- de esquema-ponto-e-trilha.sql, mais os settings/streaks e departamentos).
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table public.departments (id uuid primary key default gen_random_uuid(), name text);
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  department_id uuid not null references public.departments(id),
  joined_at timestamptz not null default now());

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  check_in timestamptz not null default now(),
  check_out timestamptz,
  is_punctual boolean,
  late_minutes integer,
  notes text);

-- índice da 20261232020000 (o teste prova que a 2ª batida do dia é recusada)
create unique index attendance_records_usuario_dia_uniq
  on public.attendance_records (((check_in at time zone 'America/Sao_Paulo')::date), user_id);

create table public.attendance_settings (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments(id),
  work_start_time time not null default '08:00',
  work_end_time time not null default '18:00',
  tolerance_minutes integer not null default 10,
  xp_punctual_checkin integer not null default 15,
  xp_streak_bonus integer not null default 50,
  streak_milestone integer not null default 5);

create table public.attendance_streaks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  current_streak integer not null default 0,
  best_streak integer not null default 0,
  last_punctual_date date,
  total_punctual_days integer not null default 0,
  updated_at timestamptz not null default now());

-- Roles do Supabase, para o teste de GRANT/REVOKE valer de verdade.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
end $$;