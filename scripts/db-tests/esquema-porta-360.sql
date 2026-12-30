-- Esquema minimo para a prova da porta indicadores-360 (E338).
-- Traz so o que as migrations 20261302110000 e 20261230140000 leem:
-- auth.uid()/has_role como no Supabase, as cinco tabelas de origem e a
-- trilha de exclusao (que a migration de gestao de chaves exige existir).
create schema if not exists auth;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::jsonb->>'sub', '')::uuid
$$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
end $$;
grant usage on schema public, auth to authenticated, anon;

create table public.user_roles (user_id uuid not null, role text not null, primary key (user_id, role));
create or replace function public.has_role(p_user_id uuid, p_role text)
returns boolean language sql stable as $$
  select exists (select 1 from public.user_roles where user_id = p_user_id and role = p_role)
$$;

create table public.custom_quests (
  id uuid primary key default gen_random_uuid(), title text not null, description text,
  deadline_days integer, created_by uuid);
create table public.quest_assignments (
  id uuid primary key default gen_random_uuid(), quest_id uuid not null, user_id uuid not null,
  started_at timestamptz, completed_at timestamptz);
create table public.kudos (
  id uuid primary key default gen_random_uuid(), from_user_id uuid not null, to_user_id uuid not null,
  created_at timestamptz not null default now());
create table public.user_certifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, issued_at timestamptz);
create table public.trail_enrollments (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, completed_at timestamptz);

-- trilha de exclusao: nomes reais, corpo vazio (o teste nao exercita a copia)
create table public.registros_excluidos (
  id uuid primary key default gen_random_uuid(), tabela text, registro_id text,
  sem_conteudo boolean not null default false, excluido_em timestamptz not null default now());
create or replace function public.arquivar_registro_excluido() returns trigger language plpgsql as $$
begin
  insert into public.registros_excluidos (tabela, registro_id, sem_conteudo)
  values (TG_TABLE_NAME, coalesce(to_jsonb(OLD)->>'id', ''), TG_ARGV[0] = 'sem_conteudo');
  return OLD;
end $$;
create or replace function public.barrar_exclusao_em_massa() returns trigger language plpgsql as $$
begin
  raise exception 'exclusao em massa bloqueada' using errcode = '42501';
end $$;
create or replace function public.barrar_truncate() returns trigger language plpgsql as $$
begin
  raise exception 'truncate bloqueado' using errcode = '42501';
end $$;