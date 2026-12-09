CREATE OR REPLACE FUNCTION public.economy_reward_source(p_kind text, p_source_id text)
 RETURNS TABLE(event_kind text, owner_id uuid, xp_amount integer, coin_amount integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_kind = 'achiev' THEN
    RETURN QUERY
      SELECT 'achiev'::text, ua.user_id, a.xp_reward, a.coin_reward
        FROM public.user_achievements ua
        JOIN public.achievements a ON a.id = ua.achievement_id
       WHERE a.key = p_source_id;
  ELSIF p_kind = 'seasonal' THEN
    RETURN QUERY
      SELECT 'seasonal'::text, usp.user_id, sc.xp_reward, sc.coin_reward
        FROM public.user_seasonal_progress usp
        JOIN public.seasonal_challenges sc ON sc.id = usp.challenge_id
       WHERE sc.id::text = p_source_id
         AND usp.claimed
         AND usp.completed_at IS NOT NULL;
  ELSIF p_kind = 'quest' THEN
    RETURN QUERY
      SELECT 'quest'::text, qa.user_id, q.xp_reward, q.coin_reward
        FROM public.quest_assignments qa
        JOIN public.custom_quests q ON q.id = qa.quest_id
       WHERE qa.id::text = p_source_id
         AND qa.completed_at IS NOT NULL;
  ELSIF p_kind = 'mission' THEN
    RETURN QUERY
      SELECT 'mission'::text, ump.user_id, m.xp_reward, m.coin_reward
        FROM public.user_mission_progress ump
        JOIN public.department_missions m ON m.id = ump.mission_id
       WHERE ump.id::text = p_source_id
         AND ump.claimed
         AND ump.completed_at IS NOT NULL;
  ELSIF p_kind = 'campaign' THEN
    -- Participacao concluida; o valor e o gravado pelo servico ao fechar a meta.
    RETURN QUERY
      SELECT 'campaign'::text, cp.user_id,
             GREATEST(cp.xp_earned, c.xp_reward),
             GREATEST(cp.coins_earned, c.coin_reward)
        FROM public.campaign_participants cp
        JOIN public.sales_campaigns c ON c.id = cp.campaign_id
       WHERE cp.id::text = p_source_id
         AND cp.completed_at IS NOT NULL;
  ELSIF p_kind = 'weekly' THEN
    -- Vencedor do desafio semanal.
    RETURN QUERY
      SELECT 'weekly'::text, wc.winner_id, wc.xp_reward, wc.coin_reward
        FROM public.weekly_challenges wc
       WHERE wc.id::text = p_source_id
         AND wc.winner_id IS NOT NULL;
  ELSIF p_kind = 'challenge' THEN
    -- Desafio automatico concluido pelo proprio usuario.
    RETURN QUERY
      SELECT 'challenge'::text, uc.user_id, uc.xp_reward, uc.coin_reward
        FROM public.user_challenges uc
       WHERE uc.id::text = p_source_id
         AND uc.user_id = auth.uid()
         AND uc.completed_at IS NOT NULL;
  ELSIF p_kind = 'duel' THEN
    -- Vencedor do duelo direto encerrado no prazo.
    RETURN QUERY
      SELECT 'duel'::text, d.winner_id, d.xp_reward, d.coin_reward
        FROM public.direct_duels d
       WHERE d.id::text = p_source_id
         AND d.status = 'completed'
         AND d.winner_id IS NOT NULL;
  ELSIF p_kind = 'checkin' THEN
    RETURN QUERY
      SELECT 'checkin'::text, ar.user_id, COALESCE(s.xp_punctual_checkin, 15), 0
        FROM public.attendance_records ar
        LEFT JOIN public.attendance_settings s ON s.department_id = (
          SELECT tm.department_id FROM public.team_members tm WHERE tm.user_id = ar.user_id
        )
       WHERE ar.id::text = p_source_id
         AND ar.is_punctual;
  ELSIF p_kind = 'kudos' THEN
    RETURN QUERY
      SELECT 'kudos'::text, k.to_user_id, COALESCE(b.xp_value, 25), 0
        FROM public.kudos k
        LEFT JOIN public.kudos_badges b ON b.id = k.badge_id
       WHERE k.id::text = p_source_id
         AND k.from_user_id = auth.uid();
  ELSIF p_kind = 'onboard' THEN
    RETURN QUERY
      SELECT 'onboard'::text, op.user_id, r.xp_reward, r.coin_reward
        FROM public.onboarding_progress op
        CROSS JOIN public.onboarding_step_rewards() r
       WHERE op.user_id = auth.uid()
         AND r.step_id = p_source_id
         AND p_source_id = ANY (op.rewards_claimed);
  ELSIF p_kind = 'mentoring' THEN
    -- Fato: as duas pontas concluiram a missao do par.
    RETURN QUERY
      SELECT 'mentoring'::text,
             mp.mentor_id,
             mm.xp_reward,
             mm.coin_reward
        FROM public.mentorship_mission_progress p
        JOIN public.mentorship_pairs mp ON mp.id = p.pair_id
        JOIN public.mentorship_missions mm ON mm.id = p.mission_id
       WHERE p.id::text = p_source_id
         AND p.completed_by_mentor
         AND p.completed_by_apprentice
         AND auth.uid() IN (mp.mentor_id, mp.apprentice_id);
  ELSIF p_kind = 'trail' THEN
    -- Fato: o concluinte tem o modulo marcado como concluido.
    RETURN QUERY
      SELECT 'trail'::text, mp.user_id, m.xp_reward, 0
        FROM public.module_progress mp
        JOIN public.trail_modules m ON m.id = mp.module_id
       WHERE mp.module_id::text = p_source_id
         AND mp.user_id = auth.uid()
         AND mp.completed_at IS NOT NULL;
  ELSE
    RAISE EXCEPTION 'evento de economia desconhecido: %', p_kind
      USING HINT = 'use achiev, seasonal, quest, mission, checkin, kudos, duel ou onboard';
  END IF;
END;
$function$
