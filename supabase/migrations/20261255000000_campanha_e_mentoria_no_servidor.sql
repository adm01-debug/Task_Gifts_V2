-- 07-fato-da-economia-forjavel-pelo-cliente, parte 3: fecha o par que sobrou.
--
-- As partes 1 e 2 (`20261243010000_conquista_desbloqueada_no_servidor.sql` e
-- `20261245010000_fatos_da_economia_no_servidor.sql`) tiraram do cliente a
-- escrita de `user_achievements`, `module_progress`, `user_challenges`,
-- `user_mission_progress`, `user_seasonal_progress` e `onboarding_progress`.
-- Ficaram de fora `campaign_participants` (+ `campaign_progress_events`) e
-- `mentorship_mission_progress`, cujo grant de escrita para `authenticated`
-- continuava aberto: o dono da linha podia gravar `xp_earned`, `coins_earned`,
-- `completed_at` e as flags de conclusao da missao, satisfazendo sozinho o
-- estado que `economy_reward_source` exigia para pagar o premio.
--
-- Mesma receita: RPC `SECURITY DEFINER` decide o fato e credita na mesma
-- transacao; as tabelas de fato passam a ser somente leitura.

-- ---------------------------------------------------------------------------
-- 1) O credito de mentoria ganha a fonte por lado. A fonte `mentoring` paga o
--    par inteiro ao mentor (owner = mentor_id) e exige as duas pontas; esta
--    paga cada pessoa pela propria parte, que e o que a UI sempre prometeu.
--    O source_id carrega o papel: '<progress_id>:mentor' / '<progress_id>:apprentice'.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.economy_reward_source(p_kind text, p_source_id text)
 RETURNS TABLE(event_kind text, owner_id uuid, xp_amount integer, coin_amount integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_kind = 'achiev' then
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
      using hint = 'use achiev, seasonal, quest, mission, checkin, kudos, duel, onboard, trail, trail_finish, mentoring ou mentoring_part';
  end if;
end $function$;


REVOKE ALL ON FUNCTION public.economy_reward_source(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.economy_reward_source(TEXT, TEXT) TO service_role;

-- ---------------------------------------------------------------------------
-- 2) Campanha: aceitar a meta. O alvo nunca passa do alvo global da campanha.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.accept_campaign_goal(p_campaign_id UUID, p_target NUMERIC DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_campaign public.sales_campaigns;
  v_target NUMERIC;
  v_row public.campaign_participants;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;

  SELECT * INTO v_campaign FROM public.sales_campaigns WHERE id = p_campaign_id;
  IF v_campaign.id IS NULL THEN
    RAISE EXCEPTION 'campanha nao encontrada';
  END IF;

  v_target := COALESCE(NULLIF(p_target, 0), v_campaign.target_individual_default);
  IF v_target IS NULL OR v_target <= 0 THEN
    v_target := v_campaign.target_individual_default;
  END IF;
  IF v_campaign.target_global > 0 AND v_target > v_campaign.target_global THEN
    v_target := v_campaign.target_global;
  END IF;

  INSERT INTO public.campaign_participants (campaign_id, user_id, target_adjusted, accepted_at, declined_at)
  VALUES (p_campaign_id, v_uid, v_target, now(), NULL)
  ON CONFLICT (campaign_id, user_id) DO UPDATE
    SET target_adjusted = excluded.target_adjusted,
        accepted_at = now(),
        declined_at = NULL
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('success', TRUE, 'participant', to_jsonb(v_row));
END;
$$;

REVOKE ALL ON FUNCTION public.accept_campaign_goal(UUID, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_campaign_goal(UUID, NUMERIC) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3) Campanha: recusar a meta.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.decline_campaign_goal(p_campaign_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row public.campaign_participants;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.sales_campaigns WHERE id = p_campaign_id) THEN
    RAISE EXCEPTION 'campanha nao encontrada';
  END IF;

  INSERT INTO public.campaign_participants (campaign_id, user_id, declined_at, accepted_at)
  VALUES (p_campaign_id, v_uid, now(), NULL)
  ON CONFLICT (campaign_id, user_id) DO UPDATE
    SET declined_at = now(),
        accepted_at = NULL
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('success', TRUE, 'participant', to_jsonb(v_row));
END;
$$;

REVOKE ALL ON FUNCTION public.decline_campaign_goal(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decline_campaign_goal(UUID) TO authenticated;

-- ---------------------------------------------------------------------------
-- 4) Campanha: registrar progresso. Grava o fato, recalcula percentual/ranking,
--    decide a conclusao e credita o premio (split_rule aplicado no servidor).
--    O valor do premio nunca vem de `xp_earned` escrito pelo cliente.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_campaign_progress(
  p_campaign_id UUID,
  p_delta NUMERIC,
  p_user_id UUID DEFAULT NULL,
  p_source TEXT DEFAULT 'manual',
  p_reference_id UUID DEFAULT NULL,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_target_uid UUID;
  v_campaign public.sales_campaigns;
  v_row public.campaign_participants;
  v_prev NUMERIC;
  v_next NUMERIC;
  v_prev_pct NUMERIC := 0;
  v_new_pct NUMERIC := 0;
  v_was_completed BOOLEAN := FALSE;
  v_just BOOLEAN := FALSE;
  v_milestone INTEGER := NULL;
  v_rule JSONB;
  v_xp INTEGER := 0;
  v_coins INTEGER := 0;
  v_credited INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;

  v_target_uid := COALESCE(p_user_id, v_uid);
  IF v_target_uid <> v_uid
     AND NOT (public.has_role(v_uid, 'admin'::public.app_role)
              OR public.has_role(v_uid, 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'so o proprio participante pode registrar o seu progresso';
  END IF;

  SELECT * INTO v_campaign FROM public.sales_campaigns WHERE id = p_campaign_id;
  IF v_campaign.id IS NULL THEN
    RAISE EXCEPTION 'campanha nao encontrada';
  END IF;

  SELECT * INTO v_row
    FROM public.campaign_participants
   WHERE campaign_id = p_campaign_id AND user_id = v_target_uid;

  v_prev := COALESCE(v_row.progress, 0);
  v_next := GREATEST(0, v_prev + COALESCE(p_delta, 0));
  v_was_completed := v_row.completed_at IS NOT NULL;
  IF COALESCE(v_row.target_adjusted, 0) > 0 THEN
    v_prev_pct := LEAST(100, (v_prev / v_row.target_adjusted) * 100);
  END IF;

  INSERT INTO public.campaign_participants (campaign_id, user_id, progress, accepted_at, target_adjusted)
  VALUES (
    p_campaign_id,
    v_target_uid,
    v_next,
    COALESCE(v_row.accepted_at, now()),
    COALESCE(v_row.target_adjusted, v_campaign.target_individual_default)
  )
  ON CONFLICT (campaign_id, user_id) DO UPDATE
    SET progress = excluded.progress,
        accepted_at = COALESCE(public.campaign_participants.accepted_at, now())
  RETURNING * INTO v_row;

  INSERT INTO public.campaign_progress_events
    (campaign_id, user_id, delta, previous_value, new_value, source, reference_id, note)
  VALUES (
    p_campaign_id, v_target_uid, COALESCE(p_delta, 0), v_prev, v_next,
    COALESCE(NULLIF(p_source, ''), 'manual'), p_reference_id, p_note
  );

  PERFORM public.recalc_campaign_progress_impl(p_campaign_id);

  SELECT * INTO v_row FROM public.campaign_participants WHERE id = v_row.id;

  IF COALESCE(v_row.target_adjusted, 0) > 0 THEN
    v_new_pct := LEAST(100, (v_row.progress / v_row.target_adjusted) * 100);
  END IF;

  IF NOT v_was_completed AND COALESCE(v_row.target_adjusted, 0) > 0
     AND v_row.progress >= v_row.target_adjusted THEN
    v_just := TRUE;
    v_rule := COALESCE(v_campaign.split_rule, '{}'::jsonb);
    v_xp := GREATEST(
      COALESCE(v_campaign.xp_reward, 0),
      ROUND(COALESCE((v_rule ->> 'xp_per_unit')::numeric, 0) * v_row.progress)
    );
    v_coins := GREATEST(
      COALESCE(v_campaign.coin_reward, 0),
      ROUND(COALESCE((v_rule ->> 'coin_per_unit')::numeric, 0) * v_row.progress)
    );

    UPDATE public.campaign_participants
       SET xp_earned = v_xp,
           coins_earned = v_coins,
           completed_at = COALESCE(completed_at, now())
     WHERE id = v_row.id
    RETURNING * INTO v_row;

    IF v_xp > 0 THEN
      SELECT c.amount INTO v_credited
        FROM public.economy_credit(v_target_uid, 'campaign', v_row.id::text, 'xp') c;
      v_xp := COALESCE(v_credited, 0);
    END IF;
    IF v_coins > 0 THEN
      SELECT c.amount INTO v_credited
        FROM public.economy_credit(v_target_uid, 'campaign', v_row.id::text, 'coins') c;
      v_coins := COALESCE(v_credited, 0);
    END IF;
  ELSIF v_new_pct > v_prev_pct THEN
    -- Marco de 25/50/75% cruzado nesta chamada (o maior). O cliente so anima;
    -- a decisao de qual marco foi cruzado fica aqui.
    v_milestone := CASE
      WHEN v_prev_pct < 75 AND v_new_pct >= 75 THEN 75
      WHEN v_prev_pct < 50 AND v_new_pct >= 50 THEN 50
      WHEN v_prev_pct < 25 AND v_new_pct >= 25 THEN 25
      ELSE NULL
    END;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'participant', to_jsonb(v_row),
    'just_completed', v_just,
    'milestone_crossed', v_milestone,
    'xp_awarded', v_xp,
    'coins_awarded', v_coins
  );
END;
$$;

REVOKE ALL ON FUNCTION public.log_campaign_progress(UUID, NUMERIC, UUID, TEXT, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_campaign_progress(UUID, NUMERIC, UUID, TEXT, UUID, TEXT) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5) Campanha: enrollment em massa (admin/manager). Idempotente por
--    (campaign_id, user_id).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bulk_enroll_campaign(p_campaign_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_campaign public.sales_campaigns;
  v_count INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;
  IF NOT (public.has_role(v_uid, 'admin'::public.app_role)
          OR public.has_role(v_uid, 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'somente admin ou gestor pode inscrever a equipe';
  END IF;

  SELECT * INTO v_campaign FROM public.sales_campaigns WHERE id = p_campaign_id;
  IF v_campaign.id IS NULL THEN
    RAISE EXCEPTION 'campanha nao encontrada';
  END IF;

  WITH alvo AS (
    SELECT tm.user_id
      FROM public.team_members tm
     WHERE v_campaign.department_id IS NOT NULL
       AND tm.department_id = v_campaign.department_id
       AND tm.user_id IS NOT NULL
    UNION
    SELECT pr.id
      FROM public.profiles_public pr
     WHERE v_campaign.department_id IS NULL
  ), inseridos AS (
    INSERT INTO public.campaign_participants (campaign_id, user_id, target_adjusted, accepted_at, declined_at)
    SELECT p_campaign_id, a.user_id, v_campaign.target_individual_default, now(), NULL
      FROM alvo a
    ON CONFLICT (campaign_id, user_id) DO UPDATE
      SET target_adjusted = excluded.target_adjusted,
          accepted_at = now(),
          declined_at = NULL
    RETURNING user_id
  )
  SELECT count(*) INTO v_count FROM inseridos;

  RETURN jsonb_build_object('success', TRUE, 'enrolled', v_count);
END;
$$;

REVOKE ALL ON FUNCTION public.bulk_enroll_campaign(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bulk_enroll_campaign(UUID) TO authenticated;

-- ---------------------------------------------------------------------------
-- 6) Mentoria: marcar a propria parte da missao. Grava a flag do lado, credita
--    quem concluiu (fonte por lado) e, quando a missao fica completa, marca
--    `rewards_claimed` e atualiza os totais da dupla — tudo no servidor.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_mentorship_mission_part(p_pair_id UUID, p_mission_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_pair public.mentorship_pairs;
  v_mission public.mentorship_missions;
  v_progress public.mentorship_mission_progress;
  v_role TEXT;
  v_source TEXT;
  v_already BOOLEAN := FALSE;
  v_was_claimed BOOLEAN := FALSE;
  v_required BOOLEAN := FALSE;
  v_settled BOOLEAN := FALSE;
  v_xp INTEGER := 0;
  v_coins INTEGER := 0;
  v_credited INTEGER;
  v_settled_row public.mentorship_mission_progress;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;

  SELECT * INTO v_pair FROM public.mentorship_pairs WHERE id = p_pair_id;
  IF v_pair.id IS NULL THEN
    RAISE EXCEPTION 'dupla de mentoria nao encontrada';
  END IF;
  IF v_uid = v_pair.mentor_id THEN
    v_role := 'mentor';
  ELSIF v_uid = v_pair.apprentice_id THEN
    v_role := 'apprentice';
  ELSE
    RAISE EXCEPTION 'voce nao faz parte desta dupla';
  END IF;
  IF COALESCE(v_pair.status, 'active') <> 'active' THEN
    RAISE EXCEPTION 'dupla de mentoria nao esta ativa';
  END IF;

  SELECT * INTO v_mission FROM public.mentorship_missions WHERE id = p_mission_id;
  IF v_mission.id IS NULL THEN
    RAISE EXCEPTION 'missao nao encontrada';
  END IF;
  IF (v_mission.mission_type = 'mentor_only' AND v_role <> 'mentor')
     OR (v_mission.mission_type = 'apprentice_only' AND v_role <> 'apprentice') THEN
    RAISE EXCEPTION 'esta missao e do outro lado da dupla';
  END IF;

  SELECT * INTO v_progress
    FROM public.mentorship_mission_progress
   WHERE pair_id = p_pair_id AND mission_id = p_mission_id;

  IF v_progress.id IS NOT NULL THEN
    v_already := CASE WHEN v_role = 'mentor' THEN v_progress.completed_by_mentor
                      ELSE v_progress.completed_by_apprentice END;
    v_was_claimed := v_progress.rewards_claimed;
  END IF;

  INSERT INTO public.mentorship_mission_progress
    (pair_id, mission_id, completed_by_mentor, mentor_completed_at, completed_by_apprentice, apprentice_completed_at)
  VALUES (
    p_pair_id,
    p_mission_id,
    v_role = 'mentor',
    CASE WHEN v_role = 'mentor' THEN now() END,
    v_role = 'apprentice',
    CASE WHEN v_role = 'apprentice' THEN now() END
  )
  ON CONFLICT (pair_id, mission_id) DO UPDATE
    SET completed_by_mentor = public.mentorship_mission_progress.completed_by_mentor OR (v_role = 'mentor'),
        mentor_completed_at = COALESCE(public.mentorship_mission_progress.mentor_completed_at,
                                       CASE WHEN v_role = 'mentor' THEN now() END),
        completed_by_apprentice = public.mentorship_mission_progress.completed_by_apprentice OR (v_role = 'apprentice'),
        apprentice_completed_at = COALESCE(public.mentorship_mission_progress.apprentice_completed_at,
                                           CASE WHEN v_role = 'apprentice' THEN now() END)
  RETURNING * INTO v_progress;

  -- Idempotente por `economy_grants`, mas o retorno so traz valor quando
  -- creditou agora (amount = 0 quando ja existia).
  IF NOT v_already THEN
    v_source := v_progress.id::text || ':' || v_role;
    IF COALESCE(v_mission.xp_reward, 0) > 0 THEN
      SELECT c.amount INTO v_credited
        FROM public.economy_credit(v_uid, 'mentoring_part', v_source, 'xp') c;
      v_xp := COALESCE(v_credited, 0);
    END IF;
    IF COALESCE(v_mission.coin_reward, 0) > 0 THEN
      SELECT c.amount INTO v_credited
        FROM public.economy_credit(v_uid, 'mentoring_part', v_source, 'coins') c;
      v_coins := COALESCE(v_credited, 0);
    END IF;
  END IF;

  v_required := CASE
    WHEN v_mission.mission_type = 'mentor_only' THEN v_progress.completed_by_mentor
    WHEN v_mission.mission_type = 'apprentice_only' THEN v_progress.completed_by_apprentice
    ELSE v_progress.completed_by_mentor AND v_progress.completed_by_apprentice
  END;

  IF v_required AND NOT v_was_claimed THEN
    UPDATE public.mentorship_mission_progress
       SET rewards_claimed = TRUE
     WHERE id = v_progress.id AND rewards_claimed = FALSE
    RETURNING * INTO v_settled_row;
    IF v_settled_row.id IS NOT NULL THEN
      v_settled := TRUE;
      v_progress := v_settled_row;
      UPDATE public.mentorship_pairs
         SET total_xp_earned = COALESCE(total_xp_earned, 0)
               + COALESCE(v_mission.xp_reward, 0) * (CASE WHEN v_mission.mission_type = 'collaborative' THEN 2 ELSE 1 END),
             total_missions_completed = COALESCE(total_missions_completed, 0) + 1
       WHERE id = p_pair_id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'role', v_role,
    'progress', to_jsonb(v_progress),
    'already', v_already,
    'xp_awarded', v_xp,
    'coins_awarded', v_coins,
    'mission_settled', v_settled
  );
END;
$$;

REVOKE ALL ON FUNCTION public.mark_mentorship_mission_part(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_mentorship_mission_part(UUID, UUID) TO authenticated;

-- ---------------------------------------------------------------------------
-- 7) Fecha a escrita direta nas tabelas de fato que sobraram: o cliente mantem
--    SELECT e passa a operar somente pelas RPCs acima.
-- ---------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.campaign_participants,
     public.campaign_progress_events,
     public.mentorship_mission_progress
  FROM authenticated, anon;

GRANT SELECT ON
  public.campaign_participants,
  public.campaign_progress_events,
  public.mentorship_mission_progress
  TO authenticated;

DROP POLICY IF EXISTS "participants_insert_self_or_admin" ON public.campaign_participants;
DROP POLICY IF EXISTS "participants_update_self_or_admin" ON public.campaign_participants;
DROP POLICY IF EXISTS "participants_delete_admin" ON public.campaign_participants;
DROP POLICY IF EXISTS "campaign_events_insert_self_or_admin" ON public.campaign_progress_events;
DROP POLICY IF EXISTS "Users can insert progress for their pairs" ON public.mentorship_mission_progress;
DROP POLICY IF EXISTS "Users can update their pair progress" ON public.mentorship_mission_progress;