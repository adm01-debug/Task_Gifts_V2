create schema if not exists auth;
-- auth.uid() do Supabase: lê o claim da sessão. Aqui, um GUC.
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table public.profiles (id uuid primary key, coins integer not null default 0);
create type public.reward_category as enum ('product','benefit','experience');
create type public.reward_rarity as enum ('common','rare','epic','legendary');
create type public.purchase_status as enum ('pending','approved','delivered','cancelled');
create table public.shop_rewards (
  id uuid primary key default gen_random_uuid(), name text not null,
  price_coins integer not null, stock integer, is_active boolean not null default true,
  category public.reward_category not null default 'product',
  rarity public.reward_rarity not null default 'common',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.shop_promotions (
  id uuid primary key default gen_random_uuid(), reward_id uuid not null references public.shop_rewards(id),
  title text not null, discount_percent integer, discount_coins integer,
  starts_at timestamptz not null default now(), ends_at timestamptz not null,
  max_claims integer, current_claims integer not null default 0, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.shop_purchases (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, reward_id uuid not null,
  quantity integer not null default 1, total_coins integer not null,
  status public.purchase_status not null default 'pending',
  risk_factors jsonb not null default '{}'::jsonb, requires_dual_approval boolean not null default false,
  created_at timestamptz not null default now());
