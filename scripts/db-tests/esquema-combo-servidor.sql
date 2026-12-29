-- Esquema mínimo para 20261301100100_combo_calculado_no_servidor.sql.
-- Funções REAIS do catálogo vivo (branch `contexto`): economy_credit, add_xp,
-- attendance_check_in e complete_trail_module. economy_reward_source é um stub
-- (o valor base de cada evento não muda o multiplicador).
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
end $$;
grant usage on schema public, auth to authenticated, anon;

create table public.profiles (id uuid primary key, xp integer not null default 0, level integer not null default 1, coins integer not null default 0);
create table public.economy_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, kind text not null, source_id text not null, credit text not null,
  amount integer not null check (amount >= 0),
  created_at timestamptz not null default now(), revoked_at timestamptz, revoke_reason text,
  unique (user_id, kind, source_id, credit));
create table public.user_combos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  combo_date date not null default current_date,
  actions_count integer not null default 0,
  current_multiplier numeric(3,1) not null default 1.0,
  max_multiplier_reached numeric(3,1) not null default 1.0,
  total_bonus_xp integer not null default 0,
  last_action_at timestamptz default now(),
  unique (user_id, combo_date));
create table public.user_power_ups (user_id uuid not null, multiplier numeric not null, expires_at timestamptz not null);
create table public.team_members (user_id uuid not null, department_id uuid, joined_at timestamptz not null default now());
create table public.attendance_records (
  id uuid primary key default gen_random_uuid(), user_id uuid not null,
  check_in timestamptz not null default now(), is_punctual boolean, late_minutes integer);
create table public.attendance_settings (
  id uuid primary key default gen_random_uuid(), department_id uuid,
  work_start_time time, tolerance_minutes integer, streak_milestone integer, xp_streak_bonus integer);
create table public.attendance_streaks (
  user_id uuid primary key, current_streak integer not null default 0, best_streak integer not null default 0,
  last_punctual_date date, total_punctual_days integer not null default 0, updated_at timestamptz default now());

create table public.fatos (source_id text primary key, owner_id uuid not null, xp integer not null);
create function public.economy_reward_source(p_kind text, p_source_id text)
returns table(event_kind text, owner_id uuid, xp_amount integer, coin_amount integer)
language sql stable as $$
  select p_kind, f.owner_id, f.xp, 0 from public.fatos f where f.source_id = p_source_id and p_kind <> 'checkin'
  union all
  select p_kind, r.user_id, 15, 0 from public.attendance_records r
   where p_kind = 'checkin' and r.id::text = p_source_id and r.is_punctual
$$;

CREATE OR REPLACE FUNCTION public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer DEFAULT 0)
 RETURNS TABLE(id uuid, xp integer, level integer, coins integer, amount integer, already boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_xp INTEGER;
  v_level INTEGER;
  v_coins INTEGER;
  v_amount INTEGER;
  v_base INTEGER;
  v_owner UUID;
  v_multiplicador NUMERIC := 1.0;
  v_multiplicador_power NUMERIC := 1.0;
  v_bonus_combo INTEGER := 0;
  v_bonus_cliente INTEGER := GREATEST(COALESCE(p_bonus, 0), 0);
BEGIN
  IF p_credit NOT IN ('xp', 'coins') THEN
    RAISE EXCEPTION 'credito invalido: %', p_credit;
  END IF;

  -- Trava de idempotencia: a linha so existe uma vez por evento/credito.
  -- Reserva de idempotencia. Quem reabre/finaliza um evento marca a reserva
  -- como revogada em vez de apagar a linha: o historico do que ja foi pago
  -- continua auditavel. Reserva viva continua bloqueando o credito repetido;
  -- reserva revogada volta a valer (o evento novo pagou de novo).
  -- `amount` NAO e zerado nem na criacao nem na reativacao: o valor pago
  -- ontem e a prova do que ja saiu do caixa, e o estorno (revogacao) leva
  -- esse valor. Quem escreve o amount e o UPDATE com `v_amount` no fim.
  INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount, revoked_at)
  VALUES (p_user_id, p_kind, p_source_id, p_credit, 0, NULL)
  ON CONFLICT (user_id, kind, source_id, credit)
  DO UPDATE SET revoked_at = NULL, revoke_reason = NULL
    WHERE public.economy_grants.revoked_at IS NOT NULL;

  IF NOT FOUND THEN
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  SELECT s.owner_id,
         CASE WHEN p_credit = 'xp' THEN s.xp_amount ELSE s.coin_amount END
    INTO v_owner, v_base
    FROM public.economy_reward_source(p_kind, p_source_id) s;

  IF v_owner IS NULL OR v_owner <> p_user_id THEN
    -- Sem fato previo para este usuario: nao credita. A reserva NAO e
    -- apagada: fica revogada, com a trilha da tentativa, e volta a valer
    -- quando o fato existir.
    UPDATE public.economy_grants g
       SET revoked_at = now(), revoke_reason = 'sem_fato_previo'
     WHERE g.user_id = p_user_id AND g.kind = p_kind
       AND g.source_id = p_source_id AND g.credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  IF COALESCE(v_base, 0) <= 0 THEN
    UPDATE public.economy_grants g SET revoked_at = now(), revoke_reason = 'sem_fato_previo'
     WHERE g.user_id = p_user_id AND g.kind = p_kind
       AND g.source_id = p_source_id AND g.credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  v_amount := v_base;

  IF p_credit = 'xp' THEN
    -- Combo vigente do destinatario, decidido aqui (o cliente nao escolhe).
    UPDATE public.user_combos uc
       SET actions_count = uc.actions_count + 1,
           last_action_at = now()
     WHERE uc.user_id = p_user_id
       AND uc.combo_date = CURRENT_DATE
    RETURNING LEAST(GREATEST(uc.max_multiplier_reached, 1.0), 2.0) INTO v_multiplicador;

    -- Power-up vigente do destinatario, tambem decidido aqui. Combo e
    -- power-up NAO empilham: dividem o mesmo teto de 2x (regra da main).
    SELECT LEAST(GREATEST(up.multiplier, 1.0), 2.0) INTO v_multiplicador_power
      FROM public.user_power_ups up
     WHERE up.user_id = p_user_id
       AND up.expires_at > now()
     ORDER BY up.expires_at DESC
     LIMIT 1;

    v_multiplicador := GREATEST(COALESCE(v_multiplicador, 1.0),
                                COALESCE(v_multiplicador_power, 1.0));
    v_bonus_combo := ROUND(v_base * (v_multiplicador - 1));

    -- Bonus de combo limitado a 2x o valor autorizado; o bonus vindo do
    -- cliente (p_bonus) mantem o mesmo teto.
    v_amount := v_base
              + LEAST(v_bonus_combo, v_base)
              + LEAST(v_bonus_cliente, v_base);

    IF LEAST(v_bonus_combo, v_base) + LEAST(v_bonus_cliente, v_base) > 0 THEN
      UPDATE public.user_combos uc
         SET total_bonus_xp = uc.total_bonus_xp
                              + LEAST(v_bonus_combo, v_base)
                              + LEAST(v_bonus_cliente, v_base)
       WHERE uc.user_id = p_user_id
         AND uc.combo_date = CURRENT_DATE;
    END IF;

    UPDATE public.profiles AS pr
       SET xp = pr.xp + v_amount,
           level = GREATEST(pr.level, floor((pr.xp + v_amount) / 1000) + 1)
     WHERE pr.id = p_user_id
     RETURNING pr.id, pr.xp, pr.level, pr.coins INTO id, v_xp, v_level, v_coins;
  ELSE
    UPDATE public.profiles AS pr
       SET coins = pr.coins + v_amount
     WHERE pr.id = p_user_id
     RETURNING pr.id, pr.xp, pr.level, pr.coins INTO id, v_xp, v_level, v_coins;
  END IF;

  IF id IS NULL THEN
    RAISE EXCEPTION 'perfil nao encontrado';
  END IF;

  UPDATE public.economy_grants g SET amount = v_amount
   WHERE g.user_id = p_user_id AND g.kind = p_kind
     AND g.source_id = p_source_id AND g.credit = p_credit;

  RETURN QUERY SELECT id, v_xp, v_level, v_coins, v_amount, FALSE;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer DEFAULT 0)
 RETURNS TABLE(id uuid, xp integer, level integer, amount integer, already boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  IF auth.uid() IS DISTINCT FROM p_user_id
     AND p_kind NOT IN ('kudos', 'weekly', 'challenge') THEN
    RAISE EXCEPTION 'add_xp so credita na propria economia'
      USING HINT = 'use o evento de kudos para o remetente creditar terceiro';
  END IF;

  RETURN QUERY
    SELECT c.id, c.xp, c.level, c.amount, c.already
      FROM public.economy_credit(p_user_id, p_kind, p_source_id, 'xp',
                                 GREATEST(COALESCE(p_bonus, 0), 0)) c;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.attendance_check_in()
 RETURNS TABLE(record_id uuid, check_in timestamp with time zone, is_punctual boolean, late_minutes integer, current_streak integer, streak_updated boolean, streak_milestone_reached boolean, xp_credited integer, xp_base integer, bonus_xp integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_agora timestamptz := now();
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_hora time := (now() AT TIME ZONE 'America/Sao_Paulo')::time;
  v_inicio time;
  v_tolerancia integer;
  v_marco integer;
  v_bonus_marco integer := 0;
  v_limite time;
  v_pontual boolean;
  v_atraso integer;
  v_id uuid;
  v_streak public.attendance_streaks;
  v_novo integer;
  v_atingiu_marco boolean := false;
  v_xp integer := 0;
  v_base integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sessao obrigatoria' USING ERRCODE = '28000';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.attendance_records r
     WHERE r.user_id = v_uid
       AND (r.check_in AT TIME ZONE 'America/Sao_Paulo')::date = v_hoje
  ) THEN
    RAISE EXCEPTION 'Você já registrou o ponto de hoje.' USING ERRCODE = '23505';
  END IF;

  SELECT s.work_start_time, s.tolerance_minutes, s.streak_milestone, s.xp_streak_bonus
    INTO v_inicio, v_tolerancia, v_marco, v_bonus_marco
    FROM public.attendance_settings s
   WHERE s.department_id = (
           SELECT t.department_id
             FROM public.team_members t
            WHERE t.user_id = v_uid
            ORDER BY t.joined_at DESC
            LIMIT 1
         )
      OR s.department_id IS NULL
   ORDER BY s.department_id NULLS LAST
   LIMIT 1;

  IF v_inicio IS NULL THEN
    v_inicio := '08:00'::time;
    v_tolerancia := 10;
    v_marco := 5;
    v_bonus_marco := 0;
  END IF;

  v_limite := v_inicio + make_interval(mins => v_tolerancia);
  v_pontual := v_hora <= v_limite;
  v_atraso := CASE
    WHEN v_pontual THEN 0
    ELSE GREATEST(0, floor(extract(epoch FROM (v_hora - v_limite)) / 60)::integer)
  END;

  INSERT INTO public.attendance_records (user_id, check_in, is_punctual, late_minutes)
  VALUES (v_uid, v_agora, v_pontual, v_atraso)
  RETURNING id INTO v_id;

  INSERT INTO public.attendance_streaks (user_id)
  VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_streak FROM public.attendance_streaks WHERE user_id = v_uid FOR UPDATE;
  v_novo := v_streak.current_streak;

  IF v_pontual AND v_streak.last_punctual_date IS DISTINCT FROM v_hoje THEN
    IF v_streak.last_punctual_date = v_hoje - 1 THEN
      v_novo := v_streak.current_streak + 1;
    ELSE
      v_novo := 1;
    END IF;

    v_atingiu_marco := v_novo > 0
      AND v_marco > 0
      AND v_novo % v_marco = 0
      AND v_novo > v_streak.current_streak;

    UPDATE public.attendance_streaks
       SET current_streak = v_novo,
           best_streak = GREATEST(best_streak, v_novo),
           last_punctual_date = v_hoje,
           total_punctual_days = total_punctual_days + 1,
           updated_at = v_agora
     WHERE user_id = v_uid;
  END IF;

  -- Crédito na mesma transação: se o combo ou o catálogo falharem, a batida
  -- também desfaz, e o colaborador pode bater o ponto de novo.
  IF v_pontual THEN
    SELECT COALESCE(r.xp_amount, 0) INTO v_base
      FROM public.economy_reward_source('checkin', v_id::text) r;

    SELECT c.amount INTO v_xp
      FROM public.add_xp(
        v_uid,
        'checkin',
        v_id::text,
        CASE WHEN v_atingiu_marco THEN GREATEST(COALESCE(v_bonus_marco, 0), 0) ELSE 0 END
      ) c;
  END IF;

  RETURN QUERY SELECT v_id, v_agora, v_pontual, v_atraso, v_novo,
                      v_pontual AND v_streak.last_punctual_date IS DISTINCT FROM v_hoje,
                      v_atingiu_marco,
                      COALESCE(v_xp, 0),
                      COALESCE(v_base, 0),
                      CASE WHEN v_atingiu_marco THEN GREATEST(COALESCE(v_bonus_marco, 0), 0) ELSE 0 END;
END;
$function$
;

revoke all on function public.economy_credit(uuid, text, text, text, integer) from public;
grant execute on function public.add_xp(uuid, text, text, integer) to authenticated;
grant execute on function public.attendance_check_in() to authenticated;

-- RLS e grants de user_combos como no catálogo vivo.
alter table public.user_combos enable row level security;
grant select, insert, update, delete on public.user_combos to authenticated;
create policy "Users can insert own combos" on public.user_combos for insert with check (auth.uid() = user_id);
create policy "Users can update own combos" on public.user_combos for update using (auth.uid() = user_id);
create policy "Users can view own combos" on public.user_combos for select using (auth.uid() = user_id);
