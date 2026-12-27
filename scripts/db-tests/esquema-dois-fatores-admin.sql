-- Esquema mínimo para 20261301200000_dois_fatores_nas_acoes_de_admin.sql.
-- As funções abaixo são as REAIS do catálogo vivo (branch contexto,
-- docs/contexto/supabase/functions/public/), não stubs.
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

create table public.team_members (user_id uuid not null, department_id uuid not null, is_manager boolean not null default false);
create table public.org_members (user_id uuid not null, org_id uuid not null, role text not null);
create table public.permissions (id uuid primary key default gen_random_uuid(), name text);
create table public.role_permissions (role_id uuid not null, permission_id uuid not null);
create table public.shop_promotions (id uuid primary key default gen_random_uuid(), title text not null);
create table public.goal_templates (id uuid primary key default gen_random_uuid(), title text);
create table public.geo_settings (id uuid primary key default gen_random_uuid(), is_enabled boolean default false);
create table public.geo_allowed_countries (id uuid primary key default gen_random_uuid(), country_code text);
create table public.nine_box_evaluations (id uuid primary key default gen_random_uuid(), user_id uuid not null, evaluator_id uuid not null);
create table public.password_reset_requests (id uuid primary key default gen_random_uuid(), user_id uuid not null, status text default 'pending');
create table public.kudos (
  id uuid primary key default gen_random_uuid(), from_user_id uuid not null, to_user_id uuid not null,
  message text not null, badge_id uuid, is_public boolean not null default true,
  created_at timestamptz not null default now());
create table public.kudos_badges (id uuid primary key default gen_random_uuid(), xp_value integer);
create table public.profiles (id uuid primary key, xp integer not null default 0, level integer not null default 1, coins integer not null default 0);
create table public.economy_grants (
  user_id uuid not null, kind text not null, source_id text not null, credit text not null,
  amount integer not null default 0, revoked_at timestamptz, revoke_reason text,
  unique (user_id, kind, source_id, credit));
create table public.user_combos (
  user_id uuid not null, combo_date date not null default current_date, actions_count integer default 0,
  last_action_at timestamptz, max_multiplier_reached numeric default 1.0, total_bonus_xp integer default 0);
create table public.user_power_ups (user_id uuid not null, multiplier numeric, expires_at timestamptz);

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
CREATE OR REPLACE FUNCTION public.is_org_admin(_user_id uuid, _org_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.org_members
    WHERE user_id = _user_id AND org_id = _org_id AND role = 'admin'
  );
$function$;
CREATE OR REPLACE FUNCTION public.pode_revisar_reset_senha(p_alvo uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND p_alvo IS NOT NULL
     AND (
       public.has_role(auth.uid(), 'admin'::app_role)
       OR (
             p_alvo <> auth.uid()
         AND NOT public.has_role(p_alvo, 'admin'::app_role)
         AND NOT public.has_role(p_alvo, 'manager'::app_role)
         AND NOT EXISTS (
               SELECT 1 FROM public.team_members tx
                WHERE tx.user_id = p_alvo AND tx.is_manager = true)
         AND EXISTS (
               SELECT 1
                 FROM public.team_members tm1
                 JOIN public.team_members tm2 ON tm2.department_id = tm1.department_id
                WHERE tm1.user_id = auth.uid()
                  AND tm1.is_manager = true
                  AND tm2.user_id = p_alvo)
       )
     );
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
CREATE OR REPLACE FUNCTION public.rbac_set_role_permissions(p_role_id uuid, p_permission_ids uuid[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Apenas administradores podem alterar permissões de papel.
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Permissão negada: apenas administradores podem alterar permissões de papel.'
      USING ERRCODE = '42501';
  END IF;

  -- Atomicamente: remove todas as permissões e reinsere as novas.
  DELETE FROM public.role_permissions WHERE role_id = p_role_id;

  IF array_length(p_permission_ids, 1) IS NOT NULL THEN
    INSERT INTO public.role_permissions (role_id, permission_id)
    SELECT p_role_id, pid
    FROM unnest(p_permission_ids) AS pid;
  END IF;
END;
$function$;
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

grant execute on function public.has_role(uuid, public.app_role) to authenticated;

create trigger dois_fatores_guarda_valor before insert or update or delete on public.economy_grants
  for each row execute function public._two_factor_guarda_porta_de_valor();

-- Policies como no catálogo vivo.
alter table public.role_permissions enable row level security;
create policy "Admins can manage role permissions" on public.role_permissions for all to public using (has_role(auth.uid(), 'admin'::app_role));
create policy "Everyone can view role permissions" on public.role_permissions for select to public using (true);
alter table public.shop_promotions enable row level security;
create policy "Admins can manage promotions" on public.shop_promotions for all to public using (has_role(auth.uid(), 'admin'::app_role));
alter table public.goal_templates enable row level security;
alter table public.geo_settings enable row level security;
alter table public.geo_allowed_countries enable row level security;
alter table public.user_roles enable row level security;
create policy "Users can view their own roles" on public.user_roles for select to public using (auth.uid() = user_id);
do $$
declare t text;
begin
  foreach t in array array['goal_templates','geo_settings','geo_allowed_countries'] loop
    execute format('create policy admin_direto on public.%I for all to authenticated using (exists (select 1 from user_roles ur where ur.user_id = auth.uid() and ur.role = ''admin''::app_role))', t);
  end loop;
end $$;
alter table public.nine_box_evaluations enable row level security;
create policy "Admins and managers can create evaluations" on public.nine_box_evaluations for insert to public with check (has_role(auth.uid(), 'admin'::app_role) or exists (select 1 from team_members tm1 join team_members tm2 on tm1.department_id = tm2.department_id where tm1.user_id = auth.uid() and tm1.is_manager = true and tm2.user_id = nine_box_evaluations.user_id));
grant select, insert, update, delete on public.nine_box_evaluations to authenticated;
alter table public.password_reset_requests enable row level security;
create policy "Managers can view team password reset requests" on public.password_reset_requests for select to authenticated using (pode_revisar_reset_senha(user_id));

grant select, insert, update, delete on public.role_permissions, public.shop_promotions, public.goal_templates,
  public.geo_settings, public.geo_allowed_countries, public.user_roles to authenticated;
grant select on public.password_reset_requests, public.team_members to authenticated;
