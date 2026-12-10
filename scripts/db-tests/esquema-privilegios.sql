-- Esquema mínimo para provar a migration de privilégios mínimos.
-- Reproduz o que o Supabase faz fora das migrations: os roles `anon`,
-- `authenticated` e `service_role`, um `auth.uid()` que lê o GUC, a ACL padrão
-- arwdDxtm em toda tabela e a policy de INSERT que a migration deve remover.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;

create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table public.profiles (id uuid primary key, coins integer not null default 0);

create table public.scratch_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  source text not null,
  source_ref text,
  dedupe_key text,
  amount integer not null default 0,
  status text not null default 'pending',
  created_at timestamptz not null default now());

alter table public.scratch_cards enable row level security;

create policy scratch_cards_admin_all on public.scratch_cards
  for all to authenticated using (false) with check (false);
create policy scratch_cards_user_insert on public.scratch_cards
  for insert to authenticated with check (user_id = auth.uid());
create policy scratch_cards_user_select on public.scratch_cards
  for select to authenticated using (user_id = auth.uid());
create policy scratch_cards_user_update on public.scratch_cards
  for update to authenticated using (user_id = auth.uid() and status = 'pending');

-- ACL padrão do Supabase (arwdDxtm) para toda tabela do schema.
grant all on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
alter default privileges in schema public grant all on tables to authenticated;

-- Lucky drop: as duas funcoes de leitura nascem executaveis por authenticated
-- (como estao em producao) e `open_lucky_drop` e' o unico caminho que sorteia.
create or replace function public.lucky_drop_rewards()
returns table (reward_type text, amount integer, rarity text, weight integer)
language sql immutable set search_path to 'public' as $$
  select 'xp'::text, 50, 'common'::text, 50
$$;
create or replace function public.lucky_drop_limite_diario()
returns integer language sql immutable set search_path to 'public' as $$ select 3 $$;
create or replace function public.open_lucky_drop(p_request_id uuid default null)
returns integer language plpgsql security definer set search_path to 'public' as $$
  begin return 0; end $$;
revoke all on function public.lucky_drop_rewards() from public;
revoke all on function public.lucky_drop_limite_diario() from public;
revoke all on function public.open_lucky_drop(uuid) from public;
grant execute on function public.lucky_drop_rewards() to authenticated, service_role;
grant execute on function public.lucky_drop_limite_diario() to authenticated, service_role;
grant execute on function public.open_lucky_drop(uuid) to authenticated;
