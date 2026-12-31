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


-- --- esquema próprio da E456 (carga de pesos, bônus com teto e estorno) ---
create table if not exists public.extrato_pontos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tipo text not null,
  pontos integer not null,
  estorna_id uuid references public.extrato_pontos(id) on delete set null,
  atraso_id uuid,
  pontos_brutos integer,
  pontos_cortados_pelo_teto integer not null default 0,
  vale_de_verdade boolean not null default false,
  explicacao text not null,
  conta_aberta jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);
create table if not exists public.pesos_tarefa (
  id uuid primary key default gen_random_uuid(),
  sistema text not null,
  tipo text not null,
  rotulo text not null,
  nota_data smallint not null default 0,
  nota_dinheiro smallint not null default 0,
  nota_cliente smallint not null default 0,
  nota_cascata smallint not null default 0,
  nota_irreversivel smallint not null default 0,
  conta_na_mae boolean not null default false,
  ajuste_resposta_rapida boolean not null default false,
  aceita_bonus_antecipacao boolean not null default true,
  pontua_por text not null default 'pessoa',
  prazo_minutos integer,
  vigente_de timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid,
  unique (sistema, tipo, vigente_de)
);

-- mesmas duas funcoes da 20261302120000 (a prova do item 2 compara peso gravado x calculado)
create or replace function public.faixa_do_peso(p_soma integer)
returns integer language sql immutable as $$
  select case
           when coalesce(p_soma, 0) between 0 and 1 then 1
           when p_soma between 2 and 3 then 2
           when p_soma between 4 and 5 then 3
           when p_soma between 6 and 7 then 4
           when p_soma >= 8 then 5
           else 1
         end;
$$;

create or replace function public.peso_do_caso(p_linha public.pesos_tarefa)
returns integer language sql immutable as $$
  select case
           when p_linha.conta_na_mae then 0
           else public.faixa_do_peso(
                  least(10,
                    p_linha.nota_data + p_linha.nota_dinheiro + p_linha.nota_cliente
                    + p_linha.nota_cascata + p_linha.nota_irreversivel
                    + case when p_linha.ajuste_resposta_rapida then 1 else 0 end))
         end;
$$;

create or replace function public.has_role(p_user uuid, p_role text)
returns boolean language sql stable as $$ select true; $$;

create or replace function public.peso_do_caso(p_linha public.pesos_tarefa)
returns integer language sql immutable as $$
  select least(10, p_linha.nota_data + p_linha.nota_dinheiro + p_linha.nota_cliente + p_linha.nota_cascata
                + p_linha.nota_irreversivel + case when p_linha.ajuste_resposta_rapida then 1 else 0 end);
$$;

