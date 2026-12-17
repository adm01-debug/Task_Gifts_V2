-- Esquema minimo para as guardas de economia e para o kit de tarefas externas.
-- Recria so o que as funcoes tocam: `auth.uid()`, a economia (`economy_credit`
-- registrado por `economy_reward_source`) e as duas tabelas do kit.
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table public.profiles (id uuid primary key);

create table public.economy_reward_source_teste (
  kind text not null, source_id text not null, owner_id uuid, xp_amount integer, coin_amount integer,
  primary key (kind, source_id));

create table public.test_credits (
  user_id uuid, kind text, source_id text, credit text, amount integer, at timestamptz default now());

-- Mesmo contrato da `economy_credit` de producao: so paga quando a origem
-- confirma o dono e o valor e positivo.
create or replace function public.economy_credit(
  p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer default 0)
returns table (id uuid, xp integer, level integer, coins integer, amount integer, already boolean)
language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_amount integer;
begin
  select s.owner_id, case when p_credit = 'xp' then s.xp_amount else s.coin_amount end
    into v_owner, v_amount
    from public.economy_reward_source_teste s
   where s.kind = p_kind and s.source_id = p_source_id;

  if v_owner is null or v_owner <> p_user_id or coalesce(v_amount, 0) <= 0 then
    return query select p_user_id, 0, 1, 0, 0, true;
    return;
  end if;

  insert into public.test_credits (user_id, kind, source_id, credit, amount)
  values (p_user_id, p_kind, p_source_id, p_credit, v_amount);

  return query select p_user_id, 0, 1, 0, v_amount, false;
end $$;

create table public.external_tasks (
  id uuid primary key default gen_random_uuid(),
  external_system text, external_id text, user_id uuid, user_email text,
  title text, description text, deadline_at timestamptz, status text default 'pending',
  xp_reward integer default 0, coin_reward integer default 0,
  xp_penalty_late integer default 0, xp_penalty_rework integer default 0,
  metadata jsonb default '{}'::jsonb, completed_at timestamptz);
create table public.task_scores (
  id uuid primary key default gen_random_uuid(), user_id uuid, title text, description text,
  source text, deadline_at timestamptz, status text);
create table public.task_penalties (
  id uuid primary key default gen_random_uuid(), user_id uuid, penalty_type text,
  xp_deducted integer, reason text);

create role anon;
create role authenticated;
create role service_role;