-- Esquema para 20261301300000_missao_e_kudos_sem_forja.sql, no estado de
-- produção ANTES da migration: as funções são a cópia literal do catálogo vivo
-- (branch `contexto`, docs/contexto/supabase/functions/public/, 27/12/2026);
-- das tabelas, só as colunas que elas usam. Policies e grants de kudos e
-- economy_grants como no vivo, para o "Desfazer" rodar como authenticated.
\set ON_ERROR_STOP on

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), auth.jwt() ->> 'sub')::uuid
$$;
grant usage on schema auth, public to anon, authenticated, service_role;

create type public.mission_frequency as enum ('daily', 'weekly', 'monthly');

create table public.profiles (
  id uuid primary key,
  xp integer not null default 0,
  coins integer not null default 0,
  level integer not null default 1);

create table public.kudos_badges (
  id uuid primary key default gen_random_uuid(),
  xp_value integer);

create table public.kudos (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null,
  to_user_id uuid not null,
  badge_id uuid references public.kudos_badges(id) on delete set null,
  message text not null,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  constraint kudos_not_self check (from_user_id <> to_user_id));

create table public.economy_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  kind text not null,
  source_id text not null,
  credit text not null check (credit in ('xp', 'coins')),
  amount integer not null check (amount >= 0),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoke_reason text,
  unique (user_id, kind, source_id, credit));

alter table public.kudos enable row level security;
create policy "Public kudos are viewable by all" on public.kudos for select
  using (is_public or from_user_id = auth.uid() or to_user_id = auth.uid());
create policy "Users can delete kudos they gave" on public.kudos for delete
  using (auth.uid() = from_user_id);
grant select, update, delete on public.kudos to authenticated;
alter table public.economy_grants enable row level security;
create policy economy_grants_select_own on public.economy_grants for select to authenticated
  using (auth.uid() = user_id);
grant select, insert, update, delete on public.economy_grants to authenticated;

create table public.user_combos (
  user_id uuid not null,
  combo_date date not null default current_date,
  actions_count integer not null default 0,
  max_multiplier_reached numeric(3,1) not null default 1.0,
  total_bonus_xp integer not null default 0,
  last_action_at timestamptz default now());
create table public.user_power_ups (user_id uuid, multiplier numeric, expires_at timestamptz);
create table public.user_two_factor (user_id uuid primary key, is_enabled boolean not null default false);
create table public.two_factor_sessions (user_id uuid, session_id text, expires_at timestamptz);

create table public.weekly_challenges (
  id uuid primary key default gen_random_uuid(),
  winner_id uuid, xp_reward integer, coin_reward integer);

create table public.department_missions (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'missao',
  metric_key text not null,
  frequency public.mission_frequency default 'weekly',
  target_value integer default 1,
  xp_reward integer default 30,
  coin_reward integer default 0,
  is_active boolean default true);
create table public.user_mission_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  mission_id uuid not null references public.department_missions(id) on delete cascade,
  current_value integer default 0,
  completed_at timestamptz,
  period_start date not null,
  period_end date not null,
  claimed boolean default false,
  unique (user_id, mission_id, period_start));

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  check_in timestamptz not null default now(),
  is_punctual boolean not null default false);
create table public.module_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, module_id uuid not null, completed_at timestamptz);
create table public.trail_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, trail_id uuid not null default gen_random_uuid(), completed_at timestamptz);
create table public.quest_assignments (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid not null default gen_random_uuid(), user_id uuid not null, completed_at timestamptz);

-- catálogo vivo: two_factor_sessao_atual__12ae32cb1ec02d01.sql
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

-- catálogo vivo: two_factor_exigir_sessao_verificada__12ae32cb1ec02d01.sql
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

-- catálogo vivo: two_factor_guarda_porta_de_valor__12ae32cb1ec02d01.sql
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

-- catálogo vivo: mission_period__7e2f2257c8ac74f1.sql
CREATE OR REPLACE FUNCTION public.mission_period(p_cadence text)
 RETURNS TABLE(period_start date, period_end date)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select case
           when p_cadence = 'daily' then (now() at time zone 'America/Sao_Paulo')::date
           when p_cadence = 'weekly' then date_trunc('week', (now() at time zone 'America/Sao_Paulo'))::date
           else date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date
         end,
         case
           when p_cadence = 'daily' then (now() at time zone 'America/Sao_Paulo')::date
           when p_cadence = 'weekly' then (date_trunc('week', (now() at time zone 'America/Sao_Paulo')) + interval '6 days')::date
           else (date_trunc('month', (now() at time zone 'America/Sao_Paulo')) + interval '1 month - 1 day')::date
         end;
$function$;

-- catálogo vivo: ensure_mission_progress__76493a4d61351015.sql
CREATE OR REPLACE FUNCTION public.ensure_mission_progress(p_user_id uuid, p_mission_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_chamador uuid := auth.uid();
  v_missao public.department_missions;
  v_ini date;
  v_fim date;
  v_linha public.user_mission_progress;
begin
  if v_chamador is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  select * into v_missao from public.department_missions m where m.id = p_mission_id;
  if v_missao.id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_mission');
  end if;

  -- Progresso de outro usuario so nas metricas em que um colega dispara o fato
  -- (kudos, quest). Fora isso, ninguem escreve progresso alheio.
  if p_user_id <> v_chamador and v_missao.metric_key not in ('kudos_given', 'kudos_received', 'quest_completed') then
    return jsonb_build_object('success', false, 'reason', 'forbidden_user');
  end if;

  select mp.period_start, mp.period_end into v_ini, v_fim
    from public.mission_period(v_missao.frequency::text) mp;

  select * into v_linha
    from public.user_mission_progress ump
   where ump.user_id = p_user_id
     and ump.mission_id = p_mission_id
     and ump.period_start = v_ini;

  if v_linha.id is null then
    insert into public.user_mission_progress (user_id, mission_id, period_start, period_end, current_value)
    values (p_user_id, p_mission_id, v_ini, v_fim, 0)
    returning * into v_linha;
  end if;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $function$;

-- catálogo vivo: advance_mission__191f8b8d9e432fa6.sql
CREATE OR REPLACE FUNCTION public.advance_mission(p_user_id uuid, p_metric_key text, p_increment integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_chamador uuid := auth.uid();
  v_missao public.department_missions;
  v_aberto jsonb;
  v_linha public.user_mission_progress;
  v_afetados integer := 0;
begin
  if v_chamador is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_increment is null or p_increment <= 0 then
    return jsonb_build_object('success', false, 'reason', 'invalid_increment');
  end if;
  if p_user_id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_user');
  end if;

  for v_missao in
    select * from public.department_missions m
     where m.metric_key = p_metric_key
       and m.is_active
  loop
    -- Reaproveita a mesma guarda de `ensure_mission_progress`.
    if p_user_id <> v_chamador and v_missao.metric_key not in ('kudos_given', 'kudos_received', 'quest_completed') then
      return jsonb_build_object('success', false, 'reason', 'forbidden_user');
    end if;

    v_aberto := public.ensure_mission_progress(p_user_id, v_missao.id);
    if not (v_aberto->>'success')::boolean then
      return v_aberto;
    end if;

    select * into v_linha
      from public.user_mission_progress ump
     where ump.id = (v_aberto->'progress'->>'id')::uuid;

    if v_linha.completed_at is not null then
      continue;
    end if;

    update public.user_mission_progress
       set current_value = least(v_missao.target_value, coalesce(current_value, 0) + p_increment),
           completed_at = case
             when coalesce(current_value, 0) + p_increment >= v_missao.target_value then now()
             else completed_at
           end
     where id = v_linha.id;

    v_afetados := v_afetados + 1;
  end loop;

  return jsonb_build_object('success', true, 'updated', v_afetados);
end $function$;

-- catálogo vivo: economy_reward_source__385df18a0a39997a.sql
CREATE OR REPLACE FUNCTION public.economy_reward_source(p_kind text, p_source_id text)
 RETURNS TABLE(event_kind text, owner_id uuid, xp_amount integer, coin_amount integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_kind = 'external_task' then
    return query
      select 'external_task'::text,
             coalesce(et.assignee_user_id, et.user_id),
             greatest(coalesce(et.xp_reward, 0), 0),
             greatest(coalesce(et.coin_reward, 0), 0)
        from public.external_tasks et
       where et.id::text = p_source_id
         and et.completed_at is not null
         and et.status in ('done', 'on_time', 'late')
         and coalesce(et.origem_tarefa, 'propria') <> 'propria'
         and et.tarefa_dono_id is not null
         and coalesce(et.xp_reward, 0) between 0 and 10000
         and coalesce(et.coin_reward, 0) between 0 and 10000;
  elsif p_kind = 'achiev' then
    return query
      select 'achiev'::text, ua.user_id, a.xp_reward, a.coin_reward
        from public.user_achievements ua
        join public.achievements a on a.id = ua.achievement_id
       where a.key = p_source_id;
  elsif p_kind = 'seasonal' then
    return query
      select 'seasonal'::text, usp.user_id, sc.xp_reward, sc.coin_reward
        from public.user_seasonal_progress usp
        join public.seasonal_challenges sc on sc.id = usp.challenge_id
       where sc.id::text = p_source_id
         and usp.claimed
         and usp.completed_at is not null;
  elsif p_kind = 'quest' then
    return query
      select 'quest'::text, qa.user_id, q.xp_reward, q.coin_reward
        from public.quest_assignments qa
        join public.custom_quests q on q.id = qa.quest_id
       where qa.id::text = p_source_id
         and qa.completed_at is not null;
  elsif p_kind = 'mission' then
    return query
      select 'mission'::text, ump.user_id, m.xp_reward, m.coin_reward
        from public.user_mission_progress ump
        join public.department_missions m on m.id = ump.mission_id
       where ump.id::text = p_source_id
         and ump.claimed
         and ump.completed_at is not null;
  elsif p_kind = 'campaign' then
    return query
      select 'campaign'::text, cp.user_id,
             greatest(cp.xp_earned, c.xp_reward),
             greatest(cp.coins_earned, c.coin_reward)
        from public.campaign_participants cp
        join public.sales_campaigns c on c.id = cp.campaign_id
       where cp.id::text = p_source_id
         and cp.completed_at is not null;
  elsif p_kind = 'weekly' then
    return query
      select 'weekly'::text, wc.winner_id, wc.xp_reward, wc.coin_reward
        from public.weekly_challenges wc
       where wc.id::text = p_source_id
         and wc.winner_id is not null;
  elsif p_kind = 'challenge' then
    -- O dono do credito e o dono da linha do desafio concluido. Antes exigia
    -- `uc.user_id = auth.uid()`, o que nunca vale quando o avanco vem de
    -- trigger (ex.: conclusao de aula); o premio entao nunca saia.
    return query
      select 'challenge'::text, uc.user_id,
             greatest(coalesce(uc.xp_reward, 0), 0),
             greatest(coalesce(uc.coin_reward, 0), 0)
        from public.user_challenges uc
       where uc.id::text = p_source_id
         and uc.completed_at is not null;
  elsif p_kind = 'duel' then
    return query
      select 'duel'::text, d.winner_id, d.xp_reward, d.coin_reward
        from public.direct_duels d
       where d.id::text = p_source_id
         and d.status = 'completed'
         and d.winner_id is not null;
  elsif p_kind = 'celebration' then
    RETURN QUERY
      SELECT 'celebration'::text,
             c.user_id,
             CASE c.celebration_type
               WHEN 'birthday' THEN 50
               WHEN 'work_anniversary' THEN 100 * LEAST(GREATEST(COALESCE(c.year_count, 0), 0), 20)
               ELSE 0
             END,
             CASE c.celebration_type
               WHEN 'birthday' THEN 25
               WHEN 'work_anniversary' THEN 50 * LEAST(GREATEST(COALESCE(c.year_count, 0), 0), 20)
               ELSE 0
             END
        FROM public.celebrations c
       WHERE c.id::text = p_source_id
         AND c.reward_granted_at IS NOT NULL
         AND c.celebration_date = CURRENT_DATE
         AND c.user_id = auth.uid();
  elsif p_kind = 'checkin' then
    return query
      select 'checkin'::text, ar.user_id, coalesce(s.xp_punctual_checkin, 15), 0
        from public.attendance_records ar
        left join public.attendance_settings s on s.department_id = (
          select tm.department_id from public.team_members tm where tm.user_id = ar.user_id
        )
       where ar.id::text = p_source_id
         and ar.is_punctual;
  elsif p_kind = 'kudos' then
    return query
      select 'kudos'::text, k.to_user_id, coalesce(b.xp_value, 25), 0
        from public.kudos k
        left join public.kudos_badges b on b.id = k.badge_id
       where k.id::text = p_source_id
         and k.from_user_id = auth.uid();
  elsif p_kind = 'onboard' then
    return query
      select 'onboard'::text, op.user_id, r.xp_reward, r.coin_reward
        from public.onboarding_progress op
        cross join public.onboarding_step_rewards() r
       where op.user_id = auth.uid()
         and r.step_id = p_source_id
         and p_source_id = any (op.rewards_claimed);
  elsif p_kind = 'mentoring' then
    return query
      select 'mentoring'::text,
             mp.mentor_id,
             mm.xp_reward,
             mm.coin_reward
        from public.mentorship_mission_progress p
        join public.mentorship_pairs mp on mp.id = p.pair_id
        join public.mentorship_missions mm on mm.id = p.mission_id
       where p.id::text = p_source_id
         and p.completed_by_mentor
         and p.completed_by_apprentice
         and auth.uid() in (mp.mentor_id, mp.apprentice_id);
  elsif p_kind = 'trail' then
    return query
      select 'trail'::text, mp.user_id, m.xp_reward, 0
        from public.module_progress mp
        join public.trail_modules m on m.id = mp.module_id
       where mp.module_id::text = p_source_id
         and mp.user_id = auth.uid()
         and mp.completed_at is not null;
  elsif p_kind = 'trail_finish' then
    return query
      select 'trail_finish'::text, te.user_id, lt.xp_reward, lt.coin_reward
        from public.trail_enrollments te
        join public.learning_trails lt on lt.id = te.trail_id
       where te.id::text = p_source_id
         and te.user_id = auth.uid()
         and te.completed_at is not null;
  ELSIF p_kind = 'mentoring_part' THEN
    RETURN QUERY
      SELECT 'mentoring_part'::text,
             CASE WHEN split_part(p_source_id, ':', 2) = 'mentor' THEN mp.mentor_id ELSE mp.apprentice_id END,
             mm.xp_reward,
             mm.coin_reward
        FROM public.mentorship_mission_progress p
        JOIN public.mentorship_pairs mp ON mp.id = p.pair_id
        JOIN public.mentorship_missions mm ON mm.id = p.mission_id
       WHERE p.id::text = split_part(p_source_id, ':', 1)
         AND CASE WHEN split_part(p_source_id, ':', 2) = 'mentor'
                  THEN p.completed_by_mentor AND auth.uid() = mp.mentor_id
                  ELSE p.completed_by_apprentice AND auth.uid() = mp.apprentice_id
             END;
  else
    raise exception 'evento de economia desconhecido: %', p_kind
      using hint = 'use external_task, achiev, seasonal, quest, mission, challenge, celebration, checkin, kudos, duel, onboard, trail, trail_finish, mentoring ou mentoring_part';
  end if;
end $function$;

-- catálogo vivo: economy_credit__22e97b82ee603a10.sql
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
$function$;

-- catálogo vivo: add_xp__0e6bb42725b8c676.sql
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
$function$;

-- catálogo vivo: give_kudos__edc9476ebbac1a80.sql
CREATE OR REPLACE FUNCTION public.give_kudos(p_to_user_id uuid, p_message text, p_badge_id uuid DEFAULT NULL::uuid, p_is_public boolean DEFAULT true)
 RETURNS TABLE(kudos_id uuid, enviados_hoje integer, xp_creditado integer, xp_repetido boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  -- Limites: 5 kudos por dia por remetente e 2 por semana para a mesma pessoa.
  -- Valores conservadores para conter uso em massa sem atrapalhar o uso normal;
  -- mover para configuração da organização é follow-up.
  c_limite_dia  constant integer := 5;
  c_limite_par  constant integer := 2;
  v_from  uuid := auth.uid();
  v_hoje  integer;
  v_par   integer;
  v_id    uuid;
  v_xp    integer := 0;
  v_already boolean := false;
  v_anterior uuid;
BEGIN
  IF v_from IS NULL THEN
    RAISE EXCEPTION 'nao autenticado' USING ERRCODE = '28000';
  END IF;

  IF p_to_user_id IS NULL OR p_to_user_id = v_from THEN
    RAISE EXCEPTION 'destinatario invalido' USING ERRCODE = '22023';
  END IF;

  IF p_message IS NULL OR length(btrim(p_message)) < 3 THEN
    RAISE EXCEPTION 'mensagem muito curta' USING ERRCODE = '22023';
  END IF;

  IF length(p_message) > 500 THEN
    RAISE EXCEPTION 'mensagem muito longa' USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO v_hoje
    FROM public.kudos k
   WHERE k.from_user_id = v_from
     AND k.created_at >= date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo';

  IF v_hoje >= c_limite_dia THEN
    RAISE EXCEPTION 'limite diario de kudos atingido (%)', c_limite_dia USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO v_par
    FROM public.kudos k
   WHERE k.from_user_id = v_from
     AND k.to_user_id = p_to_user_id
     AND k.created_at >= now() - interval '7 days';

  IF v_par >= c_limite_par THEN
    RAISE EXCEPTION 'limite semanal de kudos para esta pessoa atingido (%)', c_limite_par USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.kudos (from_user_id, to_user_id, message, badge_id, is_public)
  VALUES (v_from, p_to_user_id, btrim(p_message), p_badge_id, COALESCE(p_is_public, true))
  RETURNING id INTO v_id;

  -- economy_reward_source só entrega o valor do kudo ao remetente
  -- (auth.uid()); o crédito é do destinatário. Troca o dono dentro da
  -- transação e restaura no fim, inclusive em erro. Se falhar, o kudo fica
  -- registrado e o XP pode ser creditado depois pelo mesmo sourceId (a trava
  -- de economia_grants garante que não dobra).
  v_anterior := current_setting('request.jwt.claim.sub', true)::uuid;
  PERFORM set_config('request.jwt.claim.sub', p_to_user_id::text, true);
  PERFORM set_config('request.jwt.claims',
                     jsonb_set(COALESCE(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb),
                               '{sub}', to_jsonb(p_to_user_id::text))::text, true);
  BEGIN
    SELECT c.amount, c.already INTO v_xp, v_already
      FROM public.economy_credit(p_to_user_id, 'kudos', v_id::text, 'xp', 0) c;
  EXCEPTION WHEN OTHERS THEN
    v_xp := 0;
    v_already := true;
    RAISE WARNING 'give_kudos: credito de XP falhou para o kudo %: %', v_id, SQLERRM;
  END;
  PERFORM set_config('request.jwt.claim.sub', COALESCE(v_anterior::text, ''), true);
  PERFORM set_config('request.jwt.claims',
                     jsonb_set(COALESCE(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb),
                               '{sub}', to_jsonb(COALESCE(v_anterior::text, '')))::text, true);

  RETURN QUERY SELECT v_id, v_hoje + 1, COALESCE(v_xp, 0), COALESCE(v_already, false);
END;
$function$;

create trigger dois_fatores_guarda_valor before insert or delete or update on public.economy_grants
  for each row execute function public._two_factor_guarda_porta_de_valor();

revoke all on function public.economy_credit(uuid, text, text, text, integer),
  public.economy_reward_source(text, text) from public;
revoke all on function public.add_xp(uuid, text, text, integer),
  public.give_kudos(uuid, text, uuid, boolean),
  public.advance_mission(uuid, text, integer) from public;
grant execute on function public.add_xp(uuid, text, text, integer),
  public.give_kudos(uuid, text, uuid, boolean),
  public.advance_mission(uuid, text, integer) to authenticated;
