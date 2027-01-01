-- Esquema de teste da E237 (espelho do DP).
-- Traz o estado de PRODUCAO que a migration encontra: departments com as
-- policies antigas de administrador, team_members, profiles, app_role e
-- has_role lendo user_roles, auth.uid()/auth.jwt(), os papeis do Supabase e o
-- espelho colaboradores_sem_conta + colaborador_vinculo ja existentes.
-- Teste apenas: os dados sao ficticios.
create role anon;
create role authenticated;
create role service_role;

create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid
$$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;

create type public.app_role as enum ('admin', 'manager', 'employee');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role)
);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles ur where ur.user_id = _user_id and ur.role = _role);
$$;

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  color text default '#6366f1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());

alter table public.departments enable row level security;
create policy "Admins can manage departments" on public.departments for all to public
  using (public.has_role(auth.uid(), 'admin'::public.app_role));
create policy "Everyone can view departments" on public.departments for select to public using (true);
grant select on public.departments to anon, authenticated;
grant insert, update, delete on public.departments to authenticated;

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  department_id uuid not null references public.departments(id) on delete cascade,
  is_manager boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (user_id, department_id));

create table public.profiles (
  id uuid primary key,
  display_name text,
  email text,
  level integer not null default 1);

create table public.colaborador_vinculo (
  dp_colaborador_id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  email text,
  vinculado_por uuid,
  vinculado_em timestamptz not null default now());

alter table public.colaborador_vinculo enable row level security;
create policy "colaborador_vinculo_gestor" on public.colaborador_vinculo for select to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'manager'));
grant select on public.colaborador_vinculo to authenticated;
grant all on public.colaborador_vinculo to service_role;

create table public.colaboradores_sem_conta (
  id uuid primary key default gen_random_uuid(),
  dp_colaborador_id uuid unique,
  departamento_id uuid not null references public.departments(id) on delete restrict,
  nome text not null,
  email text not null,
  telefone_e164 text,
  user_id uuid references public.profiles(id) on delete set null,
  opt_out_grupo boolean not null default false,
  origem text not null default 'departamento_pessoal',
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint colaboradores_sem_conta_nome_tamanho check (char_length(btrim(nome)) between 2 and 80),
  constraint colaboradores_sem_conta_email_valido check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  constraint colaboradores_sem_conta_telefone_e164 check (telefone_e164 is null or telefone_e164 ~ '^\+[1-9][0-9]{9,14}$')
);

create unique index colaboradores_sem_conta_email_idx on public.colaboradores_sem_conta (lower(email));
alter table public.colaboradores_sem_conta enable row level security;
create policy "colaboradores_sem_conta_gestor" on public.colaboradores_sem_conta for select to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'manager'));
create policy "colaboradores_sem_conta_dono" on public.colaboradores_sem_conta for select to authenticated
  using (user_id = auth.uid() or lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
grant select on public.colaboradores_sem_conta to authenticated;
grant all on public.colaboradores_sem_conta to service_role;
revoke insert, update, delete, truncate on public.colaboradores_sem_conta from authenticated;
-- Revogacoes de PUBLIC/anon como a producao faz (20261297000000).
revoke all on public.colaboradores_sem_conta from public, anon;

-- A porta que a propria pessoa usa para sair do grupo (excecao legitima):
-- SECURITY DEFINER grava so opt_out_grupo da propria linha.
create or replace function public.zapp_definir_opt_out_sem_conta(p_opt_out boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if v_email = '' then
    raise exception 'sem e-mail na sessao';
  end if;
  update public.colaboradores_sem_conta
     set opt_out_grupo = p_opt_out
   where lower(email) = v_email;
  if not found then
    raise exception 'nenhum colaborador sem conta com o e-mail da sessao';
  end if;
end;
$$;
revoke all on function public.zapp_definir_opt_out_sem_conta(boolean) from public, anon;
grant execute on function public.zapp_definir_opt_out_sem_conta(boolean) to authenticated;