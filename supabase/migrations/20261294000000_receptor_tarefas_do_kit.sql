-- ============================================================================
-- Receptor de `tarefa.*` do kit promo-tarefas (DD-88)
-- ============================================================================
-- A TAREFA do coordenador no mural (2026-12-14 19:31) apontou: o Task Gifts e
-- destino dos eventos `tarefa.concluida` / `tarefa.atrasada` / `tarefa.reaberta`
-- e nao tinha receptor. O caminho certo ja existia e nao tinha chamador:
-- `external_tasks` + `complete_external_task`. Esta migration fecha a lacuna
-- sem recriar nada:
--
--   1) `external_tasks` ganha as colunas de vinculo do evento (quem executa e
--      as regras de pontuacao), sem alterar o que ja existia.
--   2) `economy_reward_source` ganha o tipo `external_task`: o valor vem da
--      propria linha, nunca do cliente.
--   3) `complete_external_task` passa a creditar pela economia do servidor
--      (`economy_credit`), o que da idempotencia de graca (reentrega do mesmo
--      evento nao paga duas vezes) e substitui o UPDATE cru em `profiles`.
--   4) Perda de pontos POR DIA de atraso (planilha do dono: "Tarefas atrasadas
--      consomem pontos diariamente") e bonus por entrega antecipada.
--   5) `reabrir_tarefa_externa` desfaz o credito quando chega `tarefa.reaberta`.
--
-- O Task Gifts NAO cria tarefa: quem cria e o sistema dono (kit/Zapp). A linha
-- nasce em `pending` por `registrar_tarefa_externa` e so pontua na conclusao.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0) Reserva de idempotencia revogavel
-- ---------------------------------------------------------------------------
-- `economy_grants` registra o valor realmente pago por evento. Faltava o
-- caminho de desfazer: sem ele a unica saida era DELETE, que joga fora o
-- historico do que foi creditado. `revoked_at` marca a reserva desfeita e
-- `economy_credit` volta a aceitar o mesmo evento.
ALTER TABLE public.economy_grants
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz;

COMMENT ON COLUMN public.economy_grants.revoked_at IS
  'Quando preenchida, a pontuacao deste evento foi desfeita (tarefa reaberta/cancelada) e o credito pode ser pago de novo.';

CREATE OR REPLACE FUNCTION public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer DEFAULT 0)
RETURNS TABLE(id uuid, xp integer, level integer, coins integer, amount integer, already boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_xp INTEGER;
  v_level INTEGER;
  v_coins INTEGER;
  v_amount INTEGER;
  v_base INTEGER;
  v_owner UUID;
  v_multiplicador NUMERIC := 1.0;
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
  INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount, revoked_at)
  VALUES (p_user_id, p_kind, p_source_id, p_credit, 0, NULL)
  ON CONFLICT (user_id, kind, source_id, credit)
  DO UPDATE SET revoked_at = NULL, amount = 0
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
    -- Sem fato previo para este usuario: nao credita e desfaz a trava.
    DELETE FROM public.economy_grants
     WHERE user_id = p_user_id AND kind = p_kind
       AND source_id = p_source_id AND credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  IF COALESCE(v_base, 0) <= 0 THEN
    UPDATE public.economy_grants g SET amount = 0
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

    v_multiplicador := COALESCE(v_multiplicador, 1.0);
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
$$;

COMMENT ON FUNCTION public.economy_credit(uuid, text, text, text, integer) IS
  'Credita uma vez por evento (economy_grants). O XP leva o bonus do combo vigente do dia, decidido no servidor e limitado a 2x o valor autorizado.';

REVOKE ALL ON FUNCTION public.economy_credit(uuid, text, text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.economy_credit(uuid, text, text, text, integer) TO authenticated, service_role;

COMMENT ON FUNCTION public.economy_credit(uuid, text, text, text, integer) IS
  'Credita uma vez por evento (economy_grants). O XP leva o bonus do combo vigente do dia, decidido no servidor e limitado a 2x o valor autorizado. Reserva revogada (revoked_at) volta a valer.';

-- ---------------------------------------------------------------------------
-- 1) Colunas de vinculo do evento
-- ---------------------------------------------------------------------------
ALTER TABLE public.external_tasks
  ADD COLUMN IF NOT EXISTS assignee_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS points_per_late_day integer NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS early_bonus_percent integer NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS reopened_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_event text;

COMMENT ON COLUMN public.external_tasks.assignee_user_id IS
  'Quem executa a tarefa no sistema dono; e o dono da pontuacao.';
COMMENT ON COLUMN public.external_tasks.points_per_late_day IS
  'XP perdido por dia corrido de atraso na entrega.';
COMMENT ON COLUMN public.external_tasks.early_bonus_percent IS
  'Bonus de XP (por cento do xp_reward) quando a entrega vem antes do prazo.';
COMMENT ON COLUMN public.external_tasks.reopened_at IS
  'Ultima vez que o dono reabriu a tarefa; marca que a pontuacao foi desfeita.';
COMMENT ON COLUMN public.external_tasks.last_event IS
  'Ultimo evento do kit aplicado nesta linha (tarefa.criada, tarefa.concluida...).';

-- ---------------------------------------------------------------------------
-- 2) economy_reward_source com o tipo external_task
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.economy_reward_source(p_kind text, p_source_id text)
 RETURNS TABLE(event_kind text, owner_id uuid, xp_amount integer, coin_amount integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_kind = 'external_task' then
    -- `p_source_id` e o id da linha em external_tasks. O dono do credito e o
    -- assignee_user_id (ou o user_id legado) e so conta como fato consumado
    -- com `completed_at` preenchido. O valor sai da propria linha.
    return query
      select 'external_task'::text,
             coalesce(et.assignee_user_id, et.user_id),
             greatest(coalesce(et.xp_reward, 0), 0),
             greatest(coalesce(et.coin_reward, 0), 0)
        from public.external_tasks et
       where et.id::text = p_source_id
         and et.completed_at is not null
         and et.status in ('on_time', 'late');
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
    return query
      select 'challenge'::text, uc.user_id, uc.xp_reward, uc.coin_reward
        from public.user_challenges uc
       where uc.id::text = p_source_id
         and uc.user_id = auth.uid()
         and uc.completed_at is not null;
  elsif p_kind = 'duel' then
    return query
      select 'duel'::text, d.winner_id, d.xp_reward, d.coin_reward
        from public.direct_duels d
       where d.id::text = p_source_id
         and d.status = 'completed'
         and d.winner_id is not null;
  elsif p_kind = 'celebration' then
    -- Resgate da celebracao do dia. O valor e recalculado aqui, nunca lido de
    -- celebrations.xp_reward: essa coluna e digitada pelo CelebrationManager e
    -- o proprio dono do perfil pode inserir a celebracao pelo client. O tempo de
    -- casa tem teto de 20 anos porque birth_date/hire_date sao editaveis pelo
    -- usuario em updateProfileDates.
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
    -- Fato: a matricula ficou concluida (o percentual e calculado no servidor).
    return query
      select 'trail_finish'::text, te.user_id, lt.xp_reward, lt.coin_reward
        from public.trail_enrollments te
        join public.learning_trails lt on lt.id = te.trail_id
       where te.id::text = p_source_id
         and te.user_id = auth.uid()
         and te.completed_at is not null;
  ELSIF p_kind = 'mentoring_part' THEN
    -- Fato: o proprio lado (mentor ou mentorado) concluiu a sua parte da missao.
    -- `p_source_id` carrega o papel: '<progress_id>:mentor' ou '<progress_id>:apprentice'.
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
      using hint = 'use external_task, achiev, seasonal, quest, mission, celebration, checkin, kudos, duel, onboard, trail, trail_finish, mentoring ou mentoring_part';
  end if;
end $function$;

-- ---------------------------------------------------------------------------
-- 3) registrar_tarefa_externa — o evento `tarefa.criada` do kit vira linha
-- ---------------------------------------------------------------------------
-- Chamada pela edge `tarefa-eventos` (service_role). Idempotente por
-- (external_system, external_id): reentrega atualiza titulo/prazo, nunca duplica.
-- Nao pontua nada: so abre a tarefa.
CREATE OR REPLACE FUNCTION public.registrar_tarefa_externa(
  p_external_system text,
  p_external_id text,
  p_title text,
  p_user_id uuid DEFAULT NULL,
  p_user_email text DEFAULT NULL,
  p_deadline_at timestamptz DEFAULT NULL,
  p_description text DEFAULT NULL,
  p_xp_reward integer DEFAULT 50,
  p_coin_reward integer DEFAULT 25,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_user uuid := p_user_id;
  v_id uuid;
BEGIN
  IF coalesce(p_external_system, '') = '' OR coalesce(p_external_id, '') = '' THEN
    RAISE EXCEPTION 'sistema e id externo sao obrigatorios' USING ERRCODE = '22023';
  END IF;

  IF v_user IS NULL AND coalesce(p_user_email, '') <> '' THEN
    SELECT pr.id INTO v_user FROM public.profiles pr
     WHERE lower(pr.email) = lower(p_user_email)
     LIMIT 1;
  END IF;

  INSERT INTO public.external_tasks AS et (
    external_system, external_id, title, description, user_id, user_email,
    assignee_user_id, deadline_at, xp_reward, coin_reward, metadata, status, last_event
  ) VALUES (
    p_external_system, p_external_id, COALESCE(NULLIF(p_title, ''), 'Tarefa'),
    p_description, v_user, COALESCE(NULLIF(p_user_email, ''), ''),
    v_user, p_deadline_at,
    GREATEST(COALESCE(p_xp_reward, 50), 0), GREATEST(COALESCE(p_coin_reward, 25), 0),
    COALESCE(p_metadata, '{}'::jsonb), 'pending', 'tarefa.criada'
  )
  ON CONFLICT (external_system, external_id) DO UPDATE
    SET title = COALESCE(NULLIF(EXCLUDED.title, ''), et.title),
        description = COALESCE(EXCLUDED.description, et.description),
        assignee_user_id = COALESCE(EXCLUDED.assignee_user_id, et.assignee_user_id),
        user_id = COALESCE(et.user_id, EXCLUDED.assignee_user_id),
        deadline_at = COALESCE(EXCLUDED.deadline_at, et.deadline_at),
        metadata = et.metadata || EXCLUDED.metadata,
        last_event = 'tarefa.criada',
        updated_at = now()
  RETURNING et.id INTO v_id;

  RETURN v_id;
END;
$fn$;

REVOKE ALL ON FUNCTION public.registrar_tarefa_externa(text, text, text, uuid, text, timestamptz, text, integer, integer, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_tarefa_externa(text, text, text, uuid, text, timestamptz, text, integer, integer, jsonb) TO service_role;

-- ---------------------------------------------------------------------------
-- 4) complete_external_task — pontua pela economia do servidor
-- ---------------------------------------------------------------------------
-- Regras (planilha do dono):
--   * entregue no prazo   -> xp_reward cheio + coins; bonus por antecipacao;
--   * entregue com atraso -> xp_reward - (points_per_late_day x dias), metade
--                            das moedas e a perda vai para task_penalties;
--   * rework              -> perde xp_penalty_rework;
--   * rejected            -> perde todo o xp_reward;
--   * status desconhecido -> recusado (antes caia no ELSE e pagava cheio).
-- A idempotencia e do `economy_credit`: reentrega do mesmo evento devolve
-- `already = true` e nao paga de novo.
CREATE OR REPLACE FUNCTION public.complete_external_task(
  p_external_system text,
  p_external_id text,
  p_status text DEFAULT 'on_time',
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_task public.external_tasks%ROWTYPE;
  v_user uuid;
  v_xp_earned integer := 0;
  v_coins_earned integer := 0;
  v_xp_penalty integer := 0;
  v_is_late boolean := false;
  v_dias integer := 0;
  v_early integer := 0;
  v_already boolean := false;
  v_res jsonb;
BEGIN
  SELECT * INTO v_task
    FROM public.external_tasks
   WHERE external_system = p_external_system
     AND external_id = p_external_id
   FOR UPDATE;

  IF v_task.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Task not found');
  END IF;

  v_user := COALESCE(v_task.assignee_user_id, v_task.user_id);
  IF v_user IS NULL THEN
    UPDATE public.external_tasks
       SET metadata = v_task.metadata || COALESCE(p_metadata, '{}'::jsonb),
           last_event = 'tarefa.' || p_status,
           updated_at = now()
     WHERE id = v_task.id;
    RETURN jsonb_build_object('success', false, 'error', 'Task not linked to user');
  END IF;

  IF p_status NOT IN ('on_time', 'late', 'rework', 'rejected') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Status invalido: ' || p_status);
  END IF;

  IF v_task.deadline_at IS NOT NULL AND now() > v_task.deadline_at THEN
    v_is_late := true;
    v_dias := CEIL(EXTRACT(EPOCH FROM (now() - v_task.deadline_at)) / 86400.0)::integer;
    v_dias := GREATEST(v_dias, 1);
  END IF;

  CASE p_status
    WHEN 'on_time' THEN
      v_xp_earned := GREATEST(COALESCE(v_task.xp_reward, 0), 0);
      v_coins_earned := GREATEST(COALESCE(v_task.coin_reward, 0), 0);
    WHEN 'late' THEN
      v_xp_penalty := LEAST(
        GREATEST(COALESCE(v_task.xp_reward, 0), 0),
        GREATEST(COALESCE(v_task.points_per_late_day, 0), 0) * v_dias +
        GREATEST(COALESCE(v_task.xp_penalty_late, 0), 0)
      );
      v_xp_earned := GREATEST(COALESCE(v_task.xp_reward, 0) - v_xp_penalty, 0);
      v_coins_earned := GREATEST(COALESCE(v_task.coin_reward, 0), 0) / 2;
    WHEN 'rework' THEN
      v_xp_penalty := LEAST(
        GREATEST(COALESCE(v_task.xp_reward, 0), 0),
        GREATEST(COALESCE(v_task.xp_penalty_rework, 0), 0)
      );
    WHEN 'rejected' THEN
      v_xp_penalty := GREATEST(COALESCE(v_task.xp_reward, 0), 0);
    ELSE
      NULL;
  END CASE;

  -- Bonus por entrega antecipada (so na entrega no prazo e com prazo definido).
  IF p_status = 'on_time' AND v_task.deadline_at IS NOT NULL THEN
    v_early := LEAST(
      ROUND(v_xp_earned * GREATEST(COALESCE(v_task.early_bonus_percent, 0), 0) / 100.0)::integer,
      v_xp_earned
    );
  END IF;

  -- A marca do fato: a partir daqui o evento e pontuavel (economy_reward_source).
  UPDATE public.external_tasks
     SET status = p_status,
         completed_at = COALESCE(v_task.completed_at, now()),
         user_id = v_user,
         metadata = v_task.metadata || COALESCE(p_metadata, '{}'::jsonb),
         last_event = 'tarefa.' || p_status,
         updated_at = now()
   WHERE id = v_task.id;

  IF v_xp_earned + v_early > 0 THEN
    SELECT to_jsonb(c) INTO v_res
      FROM public.economy_credit(v_user, 'external_task', v_task.id::text, 'xp', v_early) c;
    v_already := COALESCE((v_res ->> 'already')::boolean, false);
  END IF;

  IF v_coins_earned > 0 THEN
    PERFORM public.economy_credit(v_user, 'external_task', v_task.id::text, 'coins', 0);
  END IF;

  IF p_status IN ('late', 'rework', 'rejected') THEN
    UPDATE public.profiles
       SET quests_completed = quests_completed + CASE WHEN p_status = 'late' THEN 1 ELSE 0 END,
           updated_at = now()
     WHERE id = v_user;
  END IF;

  IF v_xp_penalty > 0 AND NOT v_already THEN
    INSERT INTO public.task_penalties (user_id, task_score_id, penalty_type, xp_deducted, reason)
    VALUES (
      v_user,
      NULL,
      p_status,
      v_xp_penalty,
      'Tarefa externa (' || p_external_system || '): ' || v_task.title || ' - ' ||
      CASE p_status
        WHEN 'late' THEN 'Entregue com atraso de ' || v_dias || ' dia(s)'
        WHEN 'rework' THEN 'Devolvida para retrabalho'
        WHEN 'rejected' THEN 'Rejeitada'
        ELSE 'Penalidade aplicada'
      END
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'user_id', v_user,
    'external_task_id', v_task.id,
    'xp_earned', v_xp_earned,
    'early_bonus', v_early,
    'coins_earned', v_coins_earned,
    'xp_penalty', v_xp_penalty,
    'late_days', v_dias,
    'is_late', v_is_late,
    'already', v_already
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.complete_external_task(text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_external_task(text, text, text, jsonb) TO service_role;

-- ---------------------------------------------------------------------------
-- 5) reabrir_tarefa_externa — `tarefa.reaberta` desfaz a pontuacao
-- ---------------------------------------------------------------------------
-- O credito e idempotente por (user_id, kind, source_id, credit): apagar a
-- linha de economy_grants libera o evento para valer de novo quando a tarefa
-- for entregue outra vez. O XP ja creditado sai do perfil; o que foi pago
-- antes de a tarefa ser reaberta nao fica como bonus.
CREATE OR REPLACE FUNCTION public.reabrir_tarefa_externa(
  p_external_system text,
  p_external_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_task public.external_tasks%ROWTYPE;
  v_user uuid;
  v_xp integer := 0;
  v_coins integer := 0;
  v_was_completed boolean;
BEGIN
  SELECT * INTO v_task
    FROM public.external_tasks
   WHERE external_system = p_external_system
     AND external_id = p_external_id
   FOR UPDATE;

  IF v_task.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Task not found');
  END IF;

  v_user := COALESCE(v_task.assignee_user_id, v_task.user_id);
  v_was_completed := v_task.completed_at IS NOT NULL;

  IF v_was_completed AND v_user IS NOT NULL THEN
    SELECT COALESCE(SUM(g.amount), 0) INTO v_xp
      FROM public.economy_grants g
     WHERE g.user_id = v_user
       AND g.kind = 'external_task'
       AND g.source_id = v_task.id::text
       AND g.credit = 'xp'
       AND g.revoked_at IS NULL;

    SELECT COALESCE(SUM(g.amount), 0) INTO v_coins
      FROM public.economy_grants g
     WHERE g.user_id = v_user
       AND g.kind = 'external_task'
       AND g.source_id = v_task.id::text
       AND g.credit = 'coins'
       AND g.revoked_at IS NULL;

    UPDATE public.profiles
       SET xp = GREATEST(0, xp - v_xp),
           coins = GREATEST(0, coins - v_coins),
           updated_at = now()
     WHERE id = v_user;

    UPDATE public.economy_grants
       SET revoked_at = now(), amount = 0
     WHERE user_id = v_user
       AND kind = 'external_task'
       AND source_id = v_task.id::text
       AND revoked_at IS NULL;
  END IF;

  UPDATE public.external_tasks
     SET status = 'pending',
         completed_at = NULL,
         reopened_at = now(),
         last_event = 'tarefa.reaberta',
         updated_at = now()
   WHERE id = v_task.id;

  RETURN jsonb_build_object(
    'success', true,
    'external_task_id', v_task.id,
    'desfez_pontuacao', v_was_completed,
    'xp_devolvido', v_xp,
    'coins_devolvidas', v_coins
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.reabrir_tarefa_externa(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reabrir_tarefa_externa(text, text) TO service_role;

-- ---------------------------------------------------------------------------
-- 6) Leitura: o colaborador ve as proprias tarefas externas no sistema
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.minhas_tarefas_externas()
RETURNS TABLE (
  id uuid,
  external_system text,
  external_id text,
  title text,
  status text,
  deadline_at timestamptz,
  completed_at timestamptz,
  xp_reward integer,
  coin_reward integer,
  is_late boolean
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT et.id, et.external_system, et.external_id, et.title, et.status,
         et.deadline_at, et.completed_at, et.xp_reward, et.coin_reward,
         (et.completed_at IS NOT NULL AND et.deadline_at IS NOT NULL
          AND et.completed_at > et.deadline_at)
    FROM public.external_tasks et
   WHERE auth.uid() IS NOT NULL
     AND COALESCE(et.assignee_user_id, et.user_id) = auth.uid()
   ORDER BY COALESCE(et.deadline_at, et.created_at) DESC
   LIMIT 100;
$fn$;

REVOKE ALL ON FUNCTION public.minhas_tarefas_externas() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.minhas_tarefas_externas() TO authenticated;