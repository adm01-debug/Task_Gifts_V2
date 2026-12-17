-- =============================================================================
-- Duelo direto encerrado e premio pago no servidor
-- -----------------------------------------------------------------------------
-- `duelsService.completeDuel` calculava o vencedor pelo delta de XP e gravava
-- `completed`, mas nunca creditava `xp_reward`/`coin_reward`, e nada no app
-- chamava o encerramento — o duelo ficava "Em Andamento" para sempre depois do
-- prazo. Creditava terceiro seria impossivel pelo cliente: `add_xp` recusa
-- `auth.uid() <> p_user_id` e `economy_credit` e' service_role-only.
--
-- 1) economy_reward_source ganha o ramo 'duel': o fato e' o duelo encerrado com
--    vencedor. Recriada com o corpo vigente (o ramo 'mission' ja' exige
--    `completed_at`, ajuste aplicado em 20261232010000).
-- 2) settle_duel encerra e paga na mesma transacao, com trava de estado
--    (`status = 'active'`) e idempotencia de `economy_grants`: dois clientes
--    encerrando ao mesmo tempo pagam uma vez so'.
-- 3) Empate nao paga: `winner_id` fica nulo, como o cliente ja' fazia.
--
-- Idempotente: CREATE OR REPLACE; nao altera dado existente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) economy_reward_source — ramo 'duel'
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.economy_reward_source(p_kind TEXT, p_source_id TEXT)
RETURNS TABLE (event_kind TEXT, owner_id UUID, xp_amount INTEGER, coin_amount INTEGER)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.economy_reward_source(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.economy_reward_source(TEXT, TEXT) TO service_role;


-- -----------------------------------------------------------------------------
-- 2) settle_duel — encerra o duelo vencido e paga o premio
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.settle_duel(p_duel_id UUID)
RETURNS TABLE (
  id UUID,
  status TEXT,
  winner_id UUID,
  challenger_xp_gained INTEGER,
  opponent_xp_gained INTEGER,
  xp_pago INTEGER,
  coins_pago INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_duel public.direct_duels%ROWTYPE;
  v_xp_desafiante INTEGER;
  v_xp_oponente INTEGER;
  v_ganho_desafiante INTEGER;
  v_ganho_oponente INTEGER;
  v_vencedor UUID;
  v_pago_xp INTEGER := 0;
  v_pago_coins INTEGER := 0;
  v_linha public.direct_duels%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sem sessao' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_duel FROM public.direct_duels d WHERE d.id = p_duel_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'duelo nao encontrado';
  END IF;

  IF v_uid NOT IN (v_duel.challenger_id, v_duel.opponent_id) THEN
    RAISE EXCEPTION 'so participante encerra o duelo' USING ERRCODE = '42501';
  END IF;

  -- Ja' encerrado: devolve o estado gravado e nao paga de novo.
  IF v_duel.status = 'completed' THEN
    RETURN QUERY
      SELECT d.id, d.status::text, d.winner_id, d.challenger_xp_gained,
             d.opponent_xp_gained, 0, 0
        FROM public.direct_duels d WHERE d.id = p_duel_id;
    RETURN;
  END IF;

  IF v_duel.status <> 'active' THEN
    RAISE EXCEPTION 'duelo nao esta em andamento: %', v_duel.status;
  END IF;

  IF v_duel.ends_at IS NOT NULL AND v_duel.ends_at > now() THEN
    RAISE EXCEPTION 'o duelo ainda esta em andamento';
  END IF;

  SELECT p.xp INTO v_xp_desafiante FROM public.profiles p WHERE p.id = v_duel.challenger_id;
  SELECT p.xp INTO v_xp_oponente FROM public.profiles p WHERE p.id = v_duel.opponent_id;

  v_ganho_desafiante := GREATEST(0, COALESCE(v_xp_desafiante, 0) - v_duel.challenger_xp_start);
  v_ganho_oponente := GREATEST(0, COALESCE(v_xp_oponente, 0) - v_duel.opponent_xp_start);

  IF v_ganho_desafiante > v_ganho_oponente THEN
    v_vencedor := v_duel.challenger_id;
  ELSIF v_ganho_oponente > v_ganho_desafiante THEN
    v_vencedor := v_duel.opponent_id;
  ELSE
    v_vencedor := NULL;
  END IF;

  UPDATE public.direct_duels d
     SET status = 'completed',
         winner_id = v_vencedor,
         challenger_xp_gained = v_ganho_desafiante,
         opponent_xp_gained = v_ganho_oponente,
         updated_at = now()
   WHERE d.id = p_duel_id
     AND d.status = 'active';

  IF NOT FOUND THEN
    -- Outro cliente encerrou entre o SELECT e o UPDATE.
    RETURN QUERY
      SELECT d.id, d.status::text, d.winner_id, d.challenger_xp_gained,
             d.opponent_xp_gained, 0, 0
        FROM public.direct_duels d WHERE d.id = p_duel_id;
    RETURN;
  END IF;

  IF v_vencedor IS NOT NULL THEN
    SELECT c.amount INTO v_pago_xp
      FROM public.economy_credit(v_vencedor, 'duel', p_duel_id::text, 'xp') c;
    SELECT c.amount INTO v_pago_coins
      FROM public.economy_credit(v_vencedor, 'duel', p_duel_id::text, 'coins') c;
  END IF;

  SELECT * INTO v_linha FROM public.direct_duels d WHERE d.id = p_duel_id;

  RETURN QUERY
    SELECT v_linha.id, v_linha.status::text, v_linha.winner_id,
           v_linha.challenger_xp_gained, v_linha.opponent_xp_gained,
           COALESCE(v_pago_xp, 0), COALESCE(v_pago_coins, 0);
END;
$$;

COMMENT ON FUNCTION public.settle_duel(UUID) IS
  'Encerra o duelo direto vencido no prazo e paga xp_reward/coin_reward ao vencedor uma vez (economy_grants). Empate nao paga.';

REVOKE ALL ON FUNCTION public.settle_duel(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.settle_duel(UUID) TO authenticated, service_role;
