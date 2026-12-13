\set ON_ERROR_STOP on

-- Estado anterior a migration: as seis tabelas com SELECT para `public`.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
end $$;

create table public.activity_comments (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid,
  user_id uuid not null,
  content text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create table public.activity_reactions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid,
  user_id uuid not null
);
create table public.announcement_reactions (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid,
  user_id uuid not null
);
create table public.quiz_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  score integer default 0
);
create table public.user_avatar_config (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique
);
create table public.user_avatar_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  item_key text
);

alter table public.activity_comments enable row level security;
alter table public.activity_reactions enable row level security;
alter table public.announcement_reactions enable row level security;
alter table public.quiz_scores enable row level security;
alter table public.user_avatar_config enable row level security;
alter table public.user_avatar_items enable row level security;

create policy "Everyone can view comments" on public.activity_comments
  as permissive for select to public using (true);
create policy "Everyone can view reactions" on public.activity_reactions
  as permissive for select to public using (true);
create policy "Everyone can view reactions" on public.announcement_reactions
  as permissive for select to public using (true);
create policy "Everyone can view scores" on public.quiz_scores
  as permissive for select to public using (true);
create policy "Users can view any avatar config" on public.user_avatar_config
  as permissive for select to public using (true);
create policy "Users can view others avatar items for display" on public.user_avatar_items
  as permissive for select to public using (true);
create policy "Users can view own avatar items" on public.user_avatar_items
  as permissive for select to public using (true);

-- Espelha o Supabase: anon tem GRANT SELECT; quem barra e' a RLS.
grant select on public.activity_comments, public.activity_reactions,
  public.announcement_reactions, public.quiz_scores,
  public.user_avatar_config, public.user_avatar_items
  to anon, authenticated;
