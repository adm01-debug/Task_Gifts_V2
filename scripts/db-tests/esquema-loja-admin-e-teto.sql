-- Esquema mínimo para 20261301200100 (grants do painel da loja) e
-- 20261301200200 (teto do resgate). purchase_shop_reward, has_role e a guarda do
-- 2FA são as funções REAIS do catálogo vivo (branch contexto).
create schema if not exists auth;
-- Mesma leitura de claims que o Supabase faz.
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create role anon nologin;
create role authenticated nologin;
grant usage on schema public, auth to anon, authenticated;
set check_function_bodies = off;

create type public.app_role as enum ('admin', 'manager', 'employee');
create table public.user_roles (user_id uuid not null, role public.app_role not null, unique (user_id, role));
create table public.user_two_factor (user_id uuid primary key, is_enabled boolean not null default false);
create table public.two_factor_sessions (
  user_id uuid not null, session_id text not null,
  verified_at timestamptz not null default now(), expires_at timestamptz not null,
  unique (user_id, session_id));
alter table public.two_factor_sessions enable row level security;
alter table public.user_two_factor enable row level security;

create type public.reward_category as enum ('product', 'benefit', 'experience');
create table public.profiles (id uuid primary key, coins integer not null default 0);
create table public.shop_rewards (
  id uuid primary key default gen_random_uuid(), name text not null, price_coins integer not null default 100,
  stock integer, is_active boolean not null default true, updated_at timestamptz not null default now());
create table public.shop_promotions (
  id uuid primary key default gen_random_uuid(), reward_id uuid not null references public.shop_rewards(id),
  title text not null default 'promo', discount_percent integer, discount_coins integer,
  starts_at timestamptz not null default now() - interval '1 day', ends_at timestamptz not null default now() + interval '1 day',
  is_active boolean not null default true, max_claims integer, current_claims integer not null default 0,
  updated_at timestamptz not null default now());
create table public.shop_purchases (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, reward_id uuid not null,
  quantity integer not null default 1, total_coins integer not null, status text not null default 'pending',
  request_id uuid, unique (user_id, request_id));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$function$;
CREATE OR REPLACE FUNCTION public._two_factor_sessao_atual()
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT coalesce(
    nullif(auth.jwt() ->> 'session_id', ''),
    'uid:' || coalesce(auth.uid()::text, '')
  );
$function$;
CREATE OR REPLACE FUNCTION public.two_factor_exigir_sessao_verificada()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_sess text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.user_two_factor
     WHERE user_id = v_uid AND is_enabled
  ) THEN
    RETURN;
  END IF;

  v_sess := public._two_factor_sessao_atual();

  IF EXISTS (
    SELECT 1 FROM public.two_factor_sessions
     WHERE user_id = v_uid
       AND session_id = v_sess
       AND expires_at > now()
  ) THEN
    RETURN;
  END IF;

  RAISE EXCEPTION 'verificação em duas etapas necessária para esta sessão'
    USING ERRCODE = '42501',
          HINT = 'Confirme o código do aplicativo autenticador para continuar.';
END;
$function$;
CREATE OR REPLACE FUNCTION public._two_factor_guarda_porta_de_valor()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.two_factor_exigir_sessao_verificada();
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;
CREATE OR REPLACE FUNCTION public.purchase_shop_reward(p_reward_id uuid, p_quantity integer, p_request_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(purchase_id uuid, total_coins integer, unit_price integer, coins_restantes integer, promotion_id uuid, already_processed boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id    uuid := auth.uid();
  v_reward     public.shop_rewards%ROWTYPE;
  v_promo      public.shop_promotions%ROWTYPE;
  v_unit       integer;
  v_total      integer;
  v_coins      integer;
  v_purchase   uuid;
  v_ja         public.shop_purchases%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'nao autenticado' USING ERRCODE = '28000';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 OR p_quantity > 50 THEN
    RAISE EXCEPTION 'quantidade invalida' USING ERRCODE = '22023';
  END IF;

  -- Repeticao da mesma operacao: devolve o que ja aconteceu, sem cobrar de novo
  -- e sem passar pelo preco/estoque (que podem ter mudado desde a 1a chamada).
  IF p_request_id IS NOT NULL THEN
    SELECT * INTO v_ja
      FROM public.shop_purchases
     WHERE user_id = v_user_id
       AND request_id = p_request_id;

    IF FOUND THEN
      SELECT pr.coins INTO v_coins FROM public.profiles pr WHERE pr.id = v_user_id;
      RETURN QUERY
        SELECT v_ja.id,
               v_ja.total_coins,
               CASE WHEN v_ja.quantity > 0 THEN v_ja.total_coins / v_ja.quantity ELSE v_ja.total_coins END,
               COALESCE(v_coins, 0),
               NULL::uuid,
               true;
      RETURN;
    END IF;
  END IF;

  -- Trava a recompensa: duas compras simultaneas do ultimo item serializam aqui.
  SELECT * INTO v_reward
    FROM public.shop_rewards
   WHERE id = p_reward_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'recompensa nao encontrada' USING ERRCODE = 'P0002';
  END IF;

  IF NOT v_reward.is_active THEN
    RAISE EXCEPTION 'recompensa indisponivel' USING ERRCODE = '22023';
  END IF;

  IF v_reward.stock IS NOT NULL AND v_reward.stock < p_quantity THEN
    RAISE EXCEPTION 'estoque insuficiente' USING ERRCODE = '22023';
  END IF;

  v_unit := v_reward.price_coins;

  -- Promocao vigente, travada SEM o filtro de limite: o limite vira recusa
  -- explicita abaixo, nunca queda silenciosa para o preco cheio.
  SELECT * INTO v_promo
    FROM public.shop_promotions
   WHERE reward_id = p_reward_id
     AND is_active
     AND now() >= starts_at
     AND now() < ends_at
   ORDER BY ends_at ASC
   LIMIT 1
   FOR UPDATE;

  IF v_promo.id IS NOT NULL
     AND v_promo.max_claims IS NOT NULL
     AND v_promo.current_claims + p_quantity > v_promo.max_claims THEN
    RAISE EXCEPTION 'promocao esgotada ou expirada' USING ERRCODE = '22023';
  END IF;

  IF v_promo.id IS NOT NULL THEN
    IF v_promo.discount_coins IS NOT NULL THEN
      v_unit := GREATEST(0, v_reward.price_coins - v_promo.discount_coins);
    ELSIF v_promo.discount_percent IS NOT NULL THEN
      v_unit := GREATEST(0, floor(v_reward.price_coins * (100 - v_promo.discount_percent) / 100.0)::integer);
    END IF;
  END IF;

  v_total := v_unit * p_quantity;

  UPDATE public.profiles AS pr
     SET coins = pr.coins - v_total
   WHERE pr.id = v_user_id
     AND pr.coins >= v_total
  RETURNING pr.coins INTO v_coins;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'coins insuficientes' USING ERRCODE = '22023';
  END IF;

  IF v_reward.stock IS NOT NULL THEN
    UPDATE public.shop_rewards
       SET stock = stock - p_quantity,
           updated_at = now()
     WHERE id = p_reward_id;
  END IF;

  INSERT INTO public.shop_purchases (user_id, reward_id, quantity, total_coins, request_id)
  VALUES (v_user_id, p_reward_id, p_quantity, v_total, p_request_id)
  RETURNING id INTO v_purchase;

  IF v_promo.id IS NOT NULL THEN
    UPDATE public.shop_promotions
       SET current_claims = current_claims + p_quantity,
           updated_at = now()
     WHERE id = v_promo.id;
  END IF;

  RETURN QUERY SELECT v_purchase, v_total, v_unit, v_coins, v_promo.id, false;
END;
$function$;

revoke all on function public.purchase_shop_reward(uuid, integer, uuid) from public, anon;
grant execute on function public.purchase_shop_reward(uuid, integer, uuid) to authenticated;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;

create trigger dois_fatores_guarda_valor before insert or update or delete on public.shop_rewards
  for each row execute function public._two_factor_guarda_porta_de_valor();

alter table public.shop_rewards enable row level security;
alter table public.shop_promotions enable row level security;
alter table public.shop_purchases enable row level security;
create policy "Admins can manage rewards" on public.shop_rewards for all to public using (has_role(auth.uid(), 'admin'::app_role));
create policy "Everyone can view active rewards" on public.shop_rewards for select to public using (is_active or has_role(auth.uid(), 'admin'::app_role));
create policy "Admins can manage promotions" on public.shop_promotions for all to public using (has_role(auth.uid(), 'admin'::app_role));
create policy "Everyone can view active promotions" on public.shop_promotions for select to public using (is_active and starts_at <= now() and ends_at > now());
create policy "Users can view own purchases" on public.shop_purchases for select to public using (auth.uid() = user_id);
-- Grants como estão no banco vivo: só SELECT.
grant select on public.shop_rewards, public.shop_promotions, public.shop_purchases to authenticated;
