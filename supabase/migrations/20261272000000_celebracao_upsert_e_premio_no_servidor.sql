-- Celebracao de aniversario / tempo de casa: o upsert do client falhava e o
-- premio anunciado na tela nunca era creditado.
--
-- Duas causas medidas em producao (celebrations = 0 linha):
--   1. celebrationsService.generateAnnualCelebrations faz
--      upsert(..., onConflict: 'user_id,celebration_type,celebration_date'),
--      mas nao existe indice unico nessa tripla (so celebrations_pkey e
--      idx_celebrations_user_id) -> o Postgres recusa com "no unique or
--      exclusion constraint matching the ON CONFLICT specification" e o
--      retorno do upsert nao era checado, entao a falha era silenciosa.
--   2. xp_reward / coin_reward aparecem no CelebrationsBanner ("+50 XP . +25
--      Coins") e no CelebrationManager, mas nada creditava: a edge
--      birthday-celebrations chamava increment_user_xp_coins e foi podada na
--      #54; o gerador do client so grava a linha.
--
-- Agora: o indice unico faz o upsert idempotente funcionar, e
-- claim_celebration_reward() recalcula o premio no servidor (por tipo e anos,
-- com teto), exige que seja o proprio dono e que a data seja hoje, marca
-- reward_granted_at uma unica vez e credita via economy_credit -- mesmo caminho
-- de combo, nivel e economy_grants usado pelas outras conquistas.

-- 1) Unicidade que o upsert do client pressupoe ------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS celebrations_user_tipo_dia_key
  ON public.celebrations (user_id, celebration_type, celebration_date);

-- 2) Marca de premio ja pago ------------------------------------------------
ALTER TABLE public.celebrations
  ADD COLUMN IF NOT EXISTS reward_granted_at timestamp with time zone;

-- 3) economy_reward_source reconhece o fato "celebracao resgatada" -----------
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
      using hint = 'use achiev, seasonal, quest, mission, celebration, checkin, kudos, duel, onboard, trail, trail_finish, mentoring ou mentoring_part';
  end if;
end $function$;

-- 4) Resgate do premio ------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_celebration_reward(p_celebration_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_user uuid := auth.uid();
  v_linha public.celebrations;
  v_xp integer;
  v_coins integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'sessao ausente' USING ERRCODE = '28000';
  END IF;

  -- A marca e a trava: so quem consegue preencher reward_granted_at credita.
  UPDATE public.celebrations c
     SET reward_granted_at = now()
   WHERE c.id = p_celebration_id
     AND c.user_id = v_user
     AND c.celebration_date = CURRENT_DATE
     AND c.reward_granted_at IS NULL
  RETURNING * INTO v_linha;

  IF v_linha.id IS NULL THEN
    SELECT * INTO v_linha FROM public.celebrations WHERE id = p_celebration_id;

    IF v_linha.id IS NULL THEN
      RETURN jsonb_build_object('status', 'nao_encontrada');
    END IF;
    IF v_linha.user_id <> v_user THEN
      RETURN jsonb_build_object('status', 'nao_e_sua');
    END IF;
    IF v_linha.celebration_date <> CURRENT_DATE THEN
      RETURN jsonb_build_object('status', 'fora_do_dia');
    END IF;

    RETURN jsonb_build_object('status', 'ja_creditado',
                              'xp', v_linha.xp_reward,
                              'coins', v_linha.coin_reward);
  END IF;

  SELECT src.xp_amount, src.coin_amount
    INTO v_xp, v_coins
    FROM public.economy_reward_source('celebration', p_celebration_id::text) src;

  IF COALESCE(v_xp, 0) <= 0 AND COALESCE(v_coins, 0) <= 0 THEN
    -- Celebracao manual (custom/milestone) nao paga premio: desfaz a trava
    -- para nao bloquear um ajuste posterior do admin.
    UPDATE public.celebrations SET reward_granted_at = NULL WHERE id = p_celebration_id;
    RETURN jsonb_build_object('status', 'sem_premio');
  END IF;

  -- Deixa na linha o valor canonico, para a tela nao mostrar o numero digitado.
  UPDATE public.celebrations c
     SET xp_reward = v_xp, coin_reward = v_coins
   WHERE c.id = p_celebration_id;

  PERFORM public.economy_credit(v_user, 'celebration', p_celebration_id::text, 'xp');
  PERFORM public.economy_credit(v_user, 'celebration', p_celebration_id::text, 'coins');

  RETURN jsonb_build_object('status', 'creditado', 'xp', v_xp, 'coins', v_coins);
END;
$fn$;

-- 5) Permissoes -------------------------------------------------------------
REVOKE ALL ON FUNCTION public.claim_celebration_reward(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_celebration_reward(uuid) TO authenticated, service_role;

-- A fonte do premio revela dono e valor de qualquer origem; o resgate a consome
-- como SECURITY DEFINER, entao nao precisa estar aberta a anon/PUBLIC.
REVOKE ALL ON FUNCTION public.economy_reward_source(text, text) FROM PUBLIC, anon;

COMMENT ON FUNCTION public.claim_celebration_reward(uuid) IS
  'Credita uma vez o premio da celebracao do dia do proprio usuario; valor recalculado no servidor.';
