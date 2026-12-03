-- =============================================================================
-- Resgate de missão e envio de kudos decididos no servidor
-- -----------------------------------------------------------------------------
-- 1) claim_mission_reward — hoje missionsService.ts:204 confere `claimed` e
--    `completed_at` no cliente e depois grava `claimed = true` sem condição:
--    dois cliques simultâneos (ou duas abas) passam os dois pelo if e gravam,
--    porque o UPDATE não tem guarda. Vira UPDATE condicional, que o banco
--    serializa.
-- 2) economy_reward_source, ramo 'mission' — exigia só `ump.claimed`, então um
--    progresso marcado como reivindicado sem nunca ter sido concluído rendia
--    XP e moedas. Passa a exigir `completed_at IS NOT NULL` (os ramos de
--    seasonal e quest já exigem o equivalente).
-- 3) give_kudos — não havia limite nenhum: o mesmo remetente podia enviar
--    kudos em massa (XP para o destinatário em cada um). A função impõe, no
--    banco, limite diário por remetente e limite semanal por par.
--
-- FASE 1, de propósito: esta migration só ADICIONA funções e aperta uma guarda
-- de crédito. Ela NÃO revoga o INSERT/UPDATE direto em `kudos` e
-- `user_mission_progress`, senão o app em produção quebraria no mesmo instante
-- em que fosse aplicada — o front ainda escreve direto. A revogação das policies
-- é a FASE 2, depois que o front passar a chamar estas RPCs.
--
-- Idempotente: CREATE OR REPLACE. Não altera dado existente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) claim_mission_reward — reivindica uma única vez, e só se concluída
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_mission_reward(p_progress_id uuid)
RETURNS TABLE (progress_id uuid, mission_id uuid, xp_reward integer, coin_reward integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_mission uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'nao autenticado' USING ERRCODE = '28000';
  END IF;

  UPDATE public.user_mission_progress AS ump
     SET claimed = true
   WHERE ump.id = p_progress_id
     AND ump.user_id = v_user_id
     AND ump.completed_at IS NOT NULL
     AND COALESCE(ump.claimed, false) = false
  RETURNING ump.mission_id INTO v_mission;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'missao nao concluida ou recompensa ja resgatada' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
    SELECT p_progress_id, v_mission, COALESCE(m.xp_reward, 0), COALESCE(m.coin_reward, 0)
      FROM public.department_missions m
     WHERE m.id = v_mission;
END;
$$;

COMMENT ON FUNCTION public.claim_mission_reward(uuid) IS
  'Marca a recompensa da missão como resgatada numa única operação condicional (dono, concluída, ainda não resgatada). O crédito em si continua passando por economy_credit.';

REVOKE ALL ON FUNCTION public.claim_mission_reward(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_mission_reward(uuid) TO authenticated;


-- -----------------------------------------------------------------------------
-- 2) give_kudos — limite diário por remetente e semanal por par, no banco
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.give_kudos(
  p_to_user_id uuid,
  p_message text,
  p_badge_id uuid DEFAULT NULL,
  p_is_public boolean DEFAULT true
)
RETURNS TABLE (kudos_id uuid, enviados_hoje integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

  RETURN QUERY SELECT v_id, v_hoje + 1;
END;
$$;

COMMENT ON FUNCTION public.give_kudos(uuid, text, uuid, boolean) IS
  'Envia kudos com limite diário por remetente (5) e semanal por par (2), validando destinatário e tamanho da mensagem no banco.';

REVOKE ALL ON FUNCTION public.give_kudos(uuid, text, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.give_kudos(uuid, text, uuid, boolean) TO authenticated;


-- -----------------------------------------------------------------------------
-- 3) economy_reward_source — ramo 'mission' passa a exigir conclusão
-- -----------------------------------------------------------------------------
-- O corpo inteiro da função é reescrito em 20261230000000; aqui só o ramo de
-- missão muda, então a função é recriada com o mesmo corpo e a guarda extra.
-- Mantido como DO para não duplicar as ~80 linhas da definição original: se a
-- função mudar lá, este bloco continua aplicando apenas o predicado que falta.
DO $migracao$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'economy_reward_source'
   LIMIT 1;

  IF v_def IS NULL THEN
    RAISE NOTICE 'economy_reward_source nao existe; nada a ajustar';
    RETURN;
  END IF;

  IF position('AND ump.completed_at IS NOT NULL' in v_def) > 0 THEN
    RAISE NOTICE 'economy_reward_source ja exige completed_at; nada a fazer';
    RETURN;
  END IF;

  v_def := replace(
    v_def,
    'WHERE ump.id::text = p_source_id' || chr(10) || '         AND ump.claimed;',
    'WHERE ump.id::text = p_source_id' || chr(10) || '         AND ump.claimed' || chr(10) || '         AND ump.completed_at IS NOT NULL;',
    -- pg_get_functiondef pode devolver CRLF conforme a plataforma que criou a funcao
    'WHERE ump.id::text = p_source_id' || chr(13) || chr(10) || '         AND ump.claimed;',
    'WHERE ump.id::text = p_source_id' || chr(13) || chr(10) || '         AND ump.claimed' || chr(13) || chr(10) || '         AND ump.completed_at IS NOT NULL;'
  );

  IF position('AND ump.completed_at IS NOT NULL' in v_def) = 0 THEN
    RAISE EXCEPTION 'nao foi possivel localizar o ramo de missao em economy_reward_source; ajuste manual necessario';
  END IF;

  EXECUTE v_def;
  RAISE NOTICE 'economy_reward_source: ramo mission passa a exigir completed_at';
END
$migracao$;
