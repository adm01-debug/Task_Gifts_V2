-- Esquema mínimo para provar 20261256000000_fecha_forjas_criticas_da_economia.
-- Reproduz o estado de produção antes da migration: roles do Supabase,
-- `auth.uid()` lendo o GUC, ACL arwdm para authenticated, policies FOR ALL
-- "user_own" nas tabelas de jogo, view profiles_public gravável e as funções
-- expostas a authenticated/anon. Só as colunas que a migration e o teste tocam.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;

create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

create table public.profiles (
  id uuid primary key,
  display_name text,
  xp integer not null default 0,
  coins integer not null default 0,
  level integer not null default 1,
  updated_at timestamptz not null default now());

create view public.profiles_public as
  select id, display_name, level, xp, coins from public.profiles;

create table public.task_scores (id uuid primary key, xp_penalty integer not null default 0);
create table public.task_penalties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  task_score_id uuid references public.task_scores(id) on delete cascade,
  penalty_type text,
  xp_deducted integer,
  coins_deducted integer,
  reason text,
  applied_by uuid,
  created_at timestamptz not null default now());

create or replace function public.apply_task_penalty(
  p_user_id uuid, p_task_score_id uuid, p_penalty_type text, p_xp_deducted integer,
  p_coins_deducted integer default 0, p_reason text default null, p_applied_by uuid default null)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v_id uuid;
begin
  insert into task_penalties (user_id, task_score_id, penalty_type, xp_deducted, coins_deducted, reason, applied_by)
  values (p_user_id, p_task_score_id, p_penalty_type, p_xp_deducted, p_coins_deducted, p_reason, p_applied_by)
  returning id into v_id;
  update profiles set xp = greatest(0, xp - p_xp_deducted), coins = greatest(0, coins - p_coins_deducted)
   where id = p_user_id;
  return v_id;
end $$;

-- Tabelas de jogo com a policy FOR ALL de produção.
create table public.memory_decks (id uuid primary key, is_active boolean not null default true);
create table public.memory_pairs (id uuid primary key default gen_random_uuid(), deck_id uuid not null);
create table public.memory_sessions (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid,
  user_id uuid not null,
  status text not null default 'active',
  pairs_total integer not null default 0,
  matched_pairs integer,
  moves integer,
  duration_ms integer,
  coins_awarded integer not null default 0,
  xp_awarded integer not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz);
create table public.bingo_cards (id uuid primary key default gen_random_uuid(), user_id uuid not null,
  cells jsonb, lines_awarded integer not null default 0, full_house_awarded boolean not null default false);
create table public.bingo_marks (id uuid primary key default gen_random_uuid(), user_id uuid not null, card_id uuid);
create table public.auction_bids (id uuid primary key default gen_random_uuid(), user_id uuid not null,
  amount integer, escrow_coins integer);
create table public.prediction_stakes (id uuid primary key default gen_random_uuid(), user_id uuid not null, amount integer);
create table public.card_set_claims (id uuid primary key default gen_random_uuid(), user_id uuid not null, set_id uuid);
create table public.sequence_attempts (id uuid primary key default gen_random_uuid(), user_id uuid not null, coins_awarded integer);
create table public.user_cards (id uuid primary key default gen_random_uuid(), user_id uuid not null, quantity integer);

do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('memory_sessions',   'memory_sessions_user_own'),
      ('bingo_cards',       'bingo_cards_user_own'),
      ('bingo_marks',       'bingo_marks_user_own'),
      ('auction_bids',      'auction_bids_user_own'),
      ('prediction_stakes', 'prediction_stakes_user_own'),
      ('card_set_claims',   'card_set_claims_user_own'),
      ('sequence_attempts', 'sequence_attempts_user_own'),
      ('user_cards',        'user_cards_user_all')
    ) as v(tabela, politica)
  loop
    execute format('alter table public.%I enable row level security', r.tabela);
    execute format(
      'create policy %I on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
      r.politica, r.tabela);
  end loop;
end $$;

-- Igual a produção: start da memória é SECURITY DEFINER e grava a sessão.
create or replace function public.start_memory_session(p_deck_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_user uuid := auth.uid();
  v_pairs integer;
  v_id uuid;
begin
  if v_user is null then raise exception 'Não autenticado'; end if;
  select count(*) into v_pairs from public.memory_pairs where deck_id = p_deck_id;
  insert into public.memory_sessions (deck_id, user_id, pairs_total, status)
  values (p_deck_id, v_user, v_pairs, 'active') returning id into v_id;
  return jsonb_build_object('success', true, 'session_id', v_id, 'pairs_total', v_pairs);
end $$;

-- Duelos, com as policies de produção.
create table public.direct_duels (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null,
  opponent_id uuid not null,
  status text not null default 'pending',
  challenger_xp_start integer default 0,
  opponent_xp_start integer default 0,
  challenger_xp_gained integer default 0,
  opponent_xp_gained integer default 0,
  winner_id uuid,
  xp_reward integer default 150,
  coin_reward integer default 75,
  duration_hours integer default 24,
  message text,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now());
alter table public.direct_duels enable row level security;
create policy "Users can create duels" on public.direct_duels for insert with check (auth.uid() = challenger_id);
create policy "Users can update their duels" on public.direct_duels for update
  using (auth.uid() = challenger_id or auth.uid() = opponent_id);
create policy "Users can view their duels" on public.direct_duels for select
  using (auth.uid() = challenger_id or auth.uid() = opponent_id);

-- Encerramento pelo servidor (versão mínima de settle_duel): SECURITY DEFINER.
create or replace function public.teste_encerra_duelo(p_duel_id uuid, p_vencedor uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  update public.direct_duels set status = 'completed', winner_id = p_vencedor where id = p_duel_id;
end $$;

-- Raspadinha e progresso de módulo.
create table public.scratch_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  source text not null,
  source_ref text,
  dedupe_key text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  constraint scratch_cards_dedupe_key_unique unique (dedupe_key));
create table public.module_progress (user_id uuid not null, module_id uuid not null, completed_at timestamptz);

create or replace function public.grant_scratch_card(p_source text, p_source_ref text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin return '{}'::jsonb; end $$;

-- Desafios semanais.
create table public.challenge_templates (
  id uuid primary key default gen_random_uuid(),
  type text, title text, description text, icon text, target integer,
  xp_reward integer, coin_reward integer, difficulty text);
create table public.user_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  type text, title text, description text, icon text, target integer, current integer,
  xp_reward integer, coin_reward integer, difficulty text,
  is_active boolean not null default true,
  completed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now());

create or replace function public.advance_challenge(p_type text, p_increment integer default 1)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin return '{}'::jsonb; end $$;
create or replace function public.reset_weekly_challenges()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin return '{}'::jsonb; end $$;
create or replace function public.refresh_weekly_challenges()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin return '{}'::jsonb; end $$;

-- ACL de produção: arwdm em tabelas e views, EXECUTE para todos nas funções.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to public, anon, authenticated, service_role;
