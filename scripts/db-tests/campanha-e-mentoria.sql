\set ON_ERROR_STOP on
BEGIN;

INSERT INTO public.sales_campaigns (id, name, department_id, target_global, target_individual_default, xp_reward, coin_reward, split_rule)
VALUES ('00000000-0000-0000-0000-0000000000c1', 'Campanha teste', '00000000-0000-0000-0000-0000000000d1', 1000, 100, 50, 20,
        '{"xp_per_unit": 0.1, "coin_per_unit": 0.05}'::jsonb);

INSERT INTO public.user_roles VALUES ('00000000-0000-0000-0000-000000000001', 'admin');
INSERT INTO public.team_members VALUES
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000d1'),
  ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000d1');

INSERT INTO public.mentorship_pairs (id, mentor_id, apprentice_id)
VALUES ('00000000-0000-0000-0000-0000000000b1',
        '00000000-0000-0000-0000-000000000002',
        '00000000-0000-0000-0000-000000000003');

INSERT INTO public.mentorship_missions (id, title, xp_reward, coin_reward, mission_type) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'Missao colaborativa', 30, 10, 'collaborative'),
  ('00000000-0000-0000-0000-0000000000a2', 'Missao do mentor', 40, 5, 'mentor_only');

-- ===========================================================================
-- CASO 1: a escrita direta nas tabelas de fato foi fechada para authenticated
-- ===========================================================================
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false);

DO $$
BEGIN
  BEGIN
    INSERT INTO public.campaign_participants (campaign_id, user_id, xp_earned)
    VALUES ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000002', 99999);
    RAISE EXCEPTION 'FALHOU: INSERT direto em campaign_participants foi aceito';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.campaign_progress_events (campaign_id, user_id, delta)
    VALUES ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000002', 500);
    RAISE EXCEPTION 'FALHOU: INSERT direto em campaign_progress_events foi aceito';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.mentorship_mission_progress (pair_id, mission_id, completed_by_mentor, completed_by_apprentice)
    VALUES ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', true, true);
    RAISE EXCEPTION 'FALHOU: INSERT direto em mentorship_mission_progress foi aceito';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
SELECT 'CASO 1 ok: escrita direta negada' AS resultado;

-- ===========================================================================
-- CASO 2: aceitar meta, com alvo limitado ao alvo global da campanha
-- ===========================================================================
DO $$
DECLARE r jsonb;
BEGIN
  r := public.accept_campaign_goal('00000000-0000-0000-0000-0000000000c1', 999999);
  IF (r #>> '{participant,target_adjusted}')::numeric <> 1000 THEN
    RAISE EXCEPTION 'FALHOU: alvo deveria ser limitado a 1000, veio %', r #>> '{participant,target_adjusted}';
  END IF;
  IF (r #>> '{participant,accepted_at}') IS NULL THEN
    RAISE EXCEPTION 'FALHOU: accepted_at nao gravado';
  END IF;
END $$;
SELECT 'CASO 2 ok: alvo limitado ao global' AS resultado;

-- ===========================================================================
-- CASO 3: progresso abaixo da meta nao paga; marco de 25% reportado
-- ===========================================================================
DO $$
DECLARE r jsonb; v_antes integer;
BEGIN
  r := public.accept_campaign_goal('00000000-0000-0000-0000-0000000000c1', 200);
  r := public.log_campaign_progress('00000000-0000-0000-0000-0000000000c1', 50, NULL, 'manual', NULL, 'primeiro lote');
  IF (r ->> 'just_completed')::boolean THEN
    RAISE EXCEPTION 'FALHOU: completou com 50 de 200';
  END IF;
  IF (r ->> 'milestone_crossed')::integer <> 25 THEN
    RAISE EXCEPTION 'FALHOU: marco esperado 25, veio %', r ->> 'milestone_crossed';
  END IF;
  IF (r #>> '{participant,progress}')::numeric <> 50 THEN
    RAISE EXCEPTION 'FALHOU: progresso esperado 50, veio %', r #>> '{participant,progress}';
  END IF;
  SELECT count(*) INTO v_antes FROM public.campaign_progress_events;
  IF v_antes <> 1 THEN
    RAISE EXCEPTION 'FALHOU: evento de progresso nao gravado (count=%)', v_antes;
  END IF;
  IF (SELECT progress_global FROM public.sales_campaigns WHERE id = '00000000-0000-0000-0000-0000000000c1') <> 50 THEN
    RAISE EXCEPTION 'FALHOU: progress_global nao recalculado';
  END IF;
  IF (SELECT count(*) FROM public.test_credits) <> 0 THEN
    RAISE EXCEPTION 'FALHOU: creditou antes de concluir';
  END IF;
END $$;
SELECT 'CASO 3 ok: progresso sem pagamento antecipado' AS resultado;

-- ===========================================================================
-- CASO 4: concluir a meta paga o valor decidido no servidor, com split_rule
-- ===========================================================================
DO $$
DECLARE r jsonb; v_xp integer; v_coins integer;
BEGIN
  r := public.log_campaign_progress('00000000-0000-0000-0000-0000000000c1', 150, NULL, 'manual', NULL, NULL);
  IF NOT (r ->> 'just_completed')::boolean THEN
    RAISE EXCEPTION 'FALHOU: nao detectou a conclusao';
  END IF;
  IF (r ->> 'xp_awarded')::integer <> 50 OR (r ->> 'coins_awarded')::integer <> 20 THEN
    RAISE EXCEPTION 'FALHOU: premio esperado 50/20, veio %/%', r ->> 'xp_awarded', r ->> 'coins_awarded';
  END IF;
  SELECT COALESCE(SUM(amount), 0) INTO v_xp FROM public.test_credits
   WHERE kind = 'campaign' AND credit = 'xp' AND user_id = '00000000-0000-0000-0000-000000000002';
  SELECT COALESCE(SUM(amount), 0) INTO v_coins FROM public.test_credits
   WHERE kind = 'campaign' AND credit = 'coins' AND user_id = '00000000-0000-0000-0000-000000000002';
  IF v_xp <> 50 OR v_coins <> 20 THEN
    RAISE EXCEPTION 'FALHOU: creditos registrados %/%', v_xp, v_coins;
  END IF;

  -- Repetir o progresso nao paga de novo (completed_at ja existe).
  r := public.log_campaign_progress('00000000-0000-0000-0000-0000000000c1', 10, NULL, 'manual', NULL, NULL);
  IF (r ->> 'just_completed')::boolean THEN
    RAISE EXCEPTION 'FALHOU: completou duas vezes';
  END IF;
  IF (SELECT count(*) FROM public.test_credits) <> 2 THEN
    RAISE EXCEPTION 'FALHOU: creditou novamente';
  END IF;
END $$;
SELECT 'CASO 4 ok: premio pago uma vez, valor do servidor' AS resultado;

-- ===========================================================================
-- CASO 5: nao se registra progresso (nem premio) no nome de outra pessoa
-- ===========================================================================
DO $$
BEGIN
  BEGIN
    PERFORM public.log_campaign_progress('00000000-0000-0000-0000-0000000000c1', 500,
      '00000000-0000-0000-0000-000000000003', 'manual', NULL, NULL);
    RAISE EXCEPTION 'FALHOU: usuario comum registrou progresso alheio';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'FALHOU:%' THEN RAISE; END IF;
  END;
END $$;
SELECT 'CASO 5 ok: progresso alheio recusado' AS resultado;

-- ===========================================================================
-- CASO 6: enrollment em massa exige admin/manager
-- ===========================================================================
DO $$
BEGIN
  BEGIN
    PERFORM public.bulk_enroll_campaign('00000000-0000-0000-0000-0000000000c1');
    RAISE EXCEPTION 'FALHOU: usuario comum inscreveu a equipe';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'FALHOU:%' THEN RAISE; END IF;
  END;
END $$;

RESET ROLE;
INSERT INTO public.user_roles VALUES ('00000000-0000-0000-0000-000000000004', 'admin');
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', false);
DO $$
DECLARE r jsonb;
BEGIN
  r := public.bulk_enroll_campaign('00000000-0000-0000-0000-0000000000c1');
  IF (r ->> 'enrolled')::integer < 2 THEN
    RAISE EXCEPTION 'FALHOU: esperava ao menos 2 inscritos, veio %', r ->> 'enrolled';
  END IF;
END $$;
SELECT 'CASO 6 ok: enrollment em massa restrito e funcional' AS resultado;

-- ===========================================================================
-- CASO 7: mentoria paga cada lado a quem concluiu (nao sempre o mentor)
-- ===========================================================================
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false);
DO $$
DECLARE r jsonb;
BEGIN
  r := public.mark_mentorship_mission_part('00000000-0000-0000-0000-0000000000b1',
                                          '00000000-0000-0000-0000-0000000000a1');
  IF (r ->> 'role') <> 'mentor' THEN
    RAISE EXCEPTION 'FALHOU: papel esperado mentor, veio %', r ->> 'role';
  END IF;
  IF (r ->> 'xp_awarded')::integer <> 30 OR (r ->> 'coins_awarded')::integer <> 10 THEN
    RAISE EXCEPTION 'FALHOU: premio do mentor esperado 30/10, veio %/%', r ->> 'xp_awarded', r ->> 'coins_awarded';
  END IF;
  IF (r ->> 'mission_settled')::boolean THEN
    RAISE EXCEPTION 'FALHOU: missao colaborativa liquidada com um lado so';
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', false);
DO $$
DECLARE r jsonb; v_xp integer;
BEGIN
  r := public.mark_mentorship_mission_part('00000000-0000-0000-0000-0000000000b1',
                                          '00000000-0000-0000-0000-0000000000a1');
  IF (r ->> 'role') <> 'apprentice' THEN
    RAISE EXCEPTION 'FALHOU: papel esperado apprentice, veio %', r ->> 'role';
  END IF;
  IF (r ->> 'xp_awarded')::integer <> 30 THEN
    RAISE EXCEPTION 'FALHOU: mentorado deveria receber 30, veio %', r ->> 'xp_awarded';
  END IF;
  SELECT COALESCE(SUM(amount), 0) INTO v_xp FROM public.test_credits
   WHERE kind = 'mentoring_part' AND credit = 'xp' AND user_id = '00000000-0000-0000-0000-000000000003';
  IF v_xp <> 30 THEN
    RAISE EXCEPTION 'FALHOU: credito do mentorado esperado 30, veio %', v_xp;
  END IF;
  IF NOT (r ->> 'mission_settled')::boolean THEN
    RAISE EXCEPTION 'FALHOU: missao colaborativa nao liquidou com os dois lados';
  END IF;
  IF (SELECT total_missions_completed FROM public.mentorship_pairs WHERE id = '00000000-0000-0000-0000-0000000000b1') <> 1 THEN
    RAISE EXCEPTION 'FALHOU: total_missions_completed nao atualizado';
  END IF;
  IF (SELECT total_xp_earned FROM public.mentorship_pairs WHERE id = '00000000-0000-0000-0000-0000000000b1') <> 60 THEN
    RAISE EXCEPTION 'FALHOU: total_xp_earned esperado 60, veio %',
      (SELECT total_xp_earned FROM public.mentorship_pairs WHERE id = '00000000-0000-0000-0000-0000000000b1');
  END IF;
END $$;
SELECT 'CASO 7 ok: cada lado recebe o proprio premio' AS resultado;

-- ===========================================================================
-- CASO 8: marcar de novo nao paga de novo; missao do outro lado e recusada
-- ===========================================================================
DO $$
DECLARE r jsonb; v_linhas integer;
BEGIN
  r := public.mark_mentorship_mission_part('00000000-0000-0000-0000-0000000000b1',
                                          '00000000-0000-0000-0000-0000000000a1');
  IF (r ->> 'xp_awarded')::integer <> 0 OR NOT (r ->> 'already')::boolean THEN
    RAISE EXCEPTION 'FALHOU: marcacao repetida pagou de novo';
  END IF;
  SELECT count(*) INTO v_linhas FROM public.test_credits WHERE kind = 'mentoring_part' AND credit = 'xp';
  IF v_linhas <> 2 THEN
    RAISE EXCEPTION 'FALHOU: esperava 2 creditos de xp de mentoria, veio %', v_linhas;
  END IF;

  BEGIN
    PERFORM public.mark_mentorship_mission_part('00000000-0000-0000-0000-0000000000b1',
                                                '00000000-0000-0000-0000-0000000000a2');
    RAISE EXCEPTION 'FALHOU: mentorado marcou missao exclusiva do mentor';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'FALHOU:%' THEN RAISE; END IF;
  END;
END $$;
SELECT 'CASO 8 ok: idempotente e respeita mission_type' AS resultado;

-- ===========================================================================
-- CASO 9: quem nao e da dupla nao marca nada
-- ===========================================================================
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', false);
DO $$
BEGIN
  BEGIN
    PERFORM public.mark_mentorship_mission_part('00000000-0000-0000-0000-0000000000b1',
                                                '00000000-0000-0000-0000-0000000000a2');
    RAISE EXCEPTION 'FALHOU: terceiro marcou missao da dupla';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'FALHOU:%' THEN RAISE; END IF;
  END;
END $$;
RESET ROLE;
SELECT 'CASO 9 ok: terceiro recusado' AS resultado;

SELECT '=== TODOS OS CASOS PASSARAM ===' AS resultado;
ROLLBACK;