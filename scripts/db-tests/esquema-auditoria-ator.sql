-- Esquema mínimo para provar a policy de INSERT de `audit_logs` fora do Supabase.
create schema if not exists auth;

create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated;
  end if;
end $$;

create type public.audit_action as enum ('user_login', 'xp_gained', 'kudos_given', 'kudos_received');

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  action public.audit_action not null,
  entity_type text not null,
  entity_id uuid,
  old_data jsonb,
  new_data jsonb,
  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now()
);

alter table public.audit_logs enable row level security;

create policy "Authenticated insert audit logs" on public.audit_logs
  for insert to authenticated
  with check (user_id = auth.uid());

create policy "Users can view own audit logs" on public.audit_logs
  for select to authenticated
  using (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert on public.audit_logs to authenticated;
