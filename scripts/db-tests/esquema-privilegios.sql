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
