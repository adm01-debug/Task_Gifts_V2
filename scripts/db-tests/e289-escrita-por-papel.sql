-- E289 - por papel: ninguem cria, edita, apaga ou conclui tarefa nem grava
-- ponto direto. Rodar em banco descartavel com a estrutura real e a
-- 20261308000000 aplicada. Termina em ROLLBACK: nao deixa dado.
\set QUIET on
\set ON_ERROR_STOP on
BEGIN;

INSERT INTO auth.users (id, email) VALUES
  ('e2890000-0000-0000-0000-00000000000a', 'e289-admin@promo.test'),
  ('e2890000-0000-0000-0000-00000000000b', 'e289-gestor@promo.test'),
  ('e2890000-0000-0000-0000-00000000000c', 'e289-colab@promo.test');
INSERT INTO public.profiles (id, email, display_name) VALUES
  ('e2890000-0000-0000-0000-00000000000a', 'e289-admin@promo.test', 'Admin'),
  ('e2890000-0000-0000-0000-00000000000b', 'e289-gestor@promo.test', 'Gestor'),
  ('e2890000-0000-0000-0000-00000000000c', 'e289-colab@promo.test', 'Colab')
ON CONFLICT (id) DO NOTHING;
UPDATE public.profiles SET xp = 100, coins = 100
 WHERE id = 'e2890000-0000-0000-0000-00000000000c';
INSERT INTO public.user_roles (user_id, role) VALUES
  ('e2890000-0000-0000-0000-00000000000a', 'admin'),
  ('e2890000-0000-0000-0000-00000000000b', 'manager')
ON CONFLICT DO NOTHING;
INSERT INTO public.task_scores (id, user_id, title) VALUES
  ('e2890000-0000-0000-0000-0000000000f1', 'e2890000-0000-0000-0000-00000000000c', 'historico');

-- Cada comando roda com o papel `authenticated` e precisa ser negado, ou (so
-- onde a barreira e a regra de linha) nao alcancar linha nenhuma.
CREATE FUNCTION pg_temp.barrado(p_quem text, p_sql text) RETURNS void
LANGUAGE plpgsql AS $f$
DECLARE v_n bigint;
BEGIN
  BEGIN
    EXECUTE p_sql;
    GET DIAGNOSTICS v_n = ROW_COUNT;
  EXCEPTION WHEN insufficient_privilege THEN
    RETURN;
  END;
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'FALHOU: % conseguiu: %', p_quem, p_sql;
  END IF;
END
$f$;

SET LOCAL ROLE authenticated;

DO $papeis$
DECLARE
  v_quem text; v_uid text; v_sql text; v_total int := 0;
BEGIN
  FOR v_quem, v_uid IN VALUES
    ('admin', 'e2890000-0000-0000-0000-00000000000a'),
    ('gestor', 'e2890000-0000-0000-0000-00000000000b'),
    ('colaborador', 'e2890000-0000-0000-0000-00000000000c')
  LOOP
    PERFORM set_config('request.jwt.claim.sub', v_uid, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
    FOREACH v_sql IN ARRAY ARRAY[
      $q$INSERT INTO public.external_tasks (external_id, external_system, user_email, title) VALUES ('x', 'x', 'e289-colab@promo.test', 'nova')$q$,
      $q$UPDATE public.external_tasks SET title = 'outra'$q$,
      $q$DELETE FROM public.external_tasks$q$,
      $q$INSERT INTO public.task_scores (user_id, title, xp_earned) VALUES ('e2890000-0000-0000-0000-00000000000c', 'nova', 999)$q$,
      $q$UPDATE public.task_scores SET xp_earned = 999$q$,
      $q$DELETE FROM public.task_scores$q$,
      $q$INSERT INTO public.task_penalties (user_id, penalty_type) VALUES ('e2890000-0000-0000-0000-00000000000c', 'late')$q$,
      $q$UPDATE public.task_penalties SET xp_deducted = 0$q$,
      $q$DELETE FROM public.task_penalties$q$,
      $q$INSERT INTO public.tarefa_pontuada (origem) VALUES ('x')$q$,
      $q$UPDATE public.tarefa_pontuada SET origem = 'x'$q$,
      $q$DELETE FROM public.tarefa_pontuada$q$,
      $q$UPDATE public.tarefa_pontuacao_config SET xp_padrao = 999$q$,
      $q$SELECT public.complete_task_score('e2890000-0000-0000-0000-0000000000f1')$q$
    ] LOOP
      PERFORM pg_temp.barrado(v_quem, v_sql);
      v_total := v_total + 1;
    END LOOP;
  END LOOP;
  RAISE NOTICE 'OK: % tentativas diretas barradas (admin, gestor, colaborador)', v_total;
END
$papeis$;

-- O que precisa continuar: gestor le o historico e aplica penalidade pela tela.
DO $mantido$
DECLARE v_id uuid; v_xp int;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'e2890000-0000-0000-0000-00000000000b', true);
  IF (SELECT count(*) FROM public.task_scores
       WHERE id = 'e2890000-0000-0000-0000-0000000000f1') <> 1 THEN
    RAISE EXCEPTION 'FALHOU: gestor deixou de ler task_scores';
  END IF;
  v_id := public.apply_task_penalty('e2890000-0000-0000-0000-00000000000c',
    'e2890000-0000-0000-0000-0000000000f1', 'late', 10, 5, 'teste');
  SELECT xp_penalty INTO v_xp FROM public.task_scores
   WHERE id = 'e2890000-0000-0000-0000-0000000000f1';
  IF v_id IS NULL OR v_xp <> 10 THEN
    RAISE EXCEPTION 'FALHOU: penalidade manual do gestor parou de funcionar';
  END IF;
  RAISE NOTICE 'OK: gestor le o historico e a penalidade manual continua';
END
$mantido$;

RESET ROLE;
DO $servico$
BEGIN
  IF NOT has_function_privilege('service_role',
       'public.complete_task_score(uuid,public.task_completion_status)', 'EXECUTE')
     OR NOT has_table_privilege('service_role', 'public.task_scores', 'INSERT') THEN
    RAISE EXCEPTION 'FALHOU: service_role perdeu acesso';
  END IF;
  RAISE NOTICE 'OK: service_role mantido';
END
$servico$;
ROLLBACK;
