-- Prova da 20261304093000. Rodar: scripts/db-tests/rodar.sh scripts/db-tests/pesquisa-rapida-anonima.sql
\set ON_ERROR_STOP on
INSERT INTO public.user_roles VALUES
  ('a0000000-0000-0000-0000-000000000001', 'admin'),
  ('a0000000-0000-0000-0000-000000000002', 'manager');
INSERT INTO public.pulse_surveys (id, title, is_anonymous) VALUES
  ('50000000-0000-0000-0000-000000000001', 'Anonima', true),
  ('50000000-0000-0000-0000-000000000002', 'Identificada', false),
  ('50000000-0000-0000-0000-000000000003', 'Anonima sem resposta', true);
INSERT INTO public.pulse_responses (survey_id, user_id, answers) VALUES
  ('50000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', '{"q":5}'),
  ('50000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', '{"q":2}'),
  ('50000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', '{"q":4}');

SET ROLE authenticated;
DO $$
DECLARE v_quem uuid; v_n int; v_lista text;
BEGIN
  FOREACH v_quem IN ARRAY ARRAY['a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002']::uuid[] LOOP
    PERFORM set_config('request.jwt.claim.sub', v_quem::text, false);
    SELECT count(*) INTO v_n FROM public.pulse_responses WHERE survey_id = '50000000-0000-0000-0000-000000000001';
    IF v_n <> 0 THEN RAISE EXCEPTION 'FALHOU 1: gestao leu % linhas da anonima', v_n; END IF;
    SELECT count(*) INTO v_n FROM public.pulse_responses WHERE survey_id = '50000000-0000-0000-0000-000000000002';
    IF v_n <> 1 THEN RAISE EXCEPTION 'FALHOU 2: identificada deveria dar 1, deu %', v_n; END IF;
    SELECT string_agg(x::text, ' ') INTO v_lista
      FROM public.pulse_respostas_sem_autor('50000000-0000-0000-0000-000000000001') x;
    IF v_lista <> '{"q": 2} {"q": 5}' THEN RAISE EXCEPTION 'FALHOU 3: %', v_lista; END IF;
  END LOOP;
  RAISE NOTICE 'ok 1-3: anonima sem autor, identificada continua, resultado completo';

  BEGIN
    UPDATE public.pulse_surveys SET is_anonymous = false WHERE id = '50000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'FALHOU 4: anonima respondida virou identificada';
  EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok 4: anonima respondida nao vira identificada';
  END;
  UPDATE public.pulse_surveys SET is_anonymous = false WHERE id = '50000000-0000-0000-0000-000000000003';
  UPDATE public.pulse_surveys SET status = 'closed' WHERE id = '50000000-0000-0000-0000-000000000001';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 1 THEN RAISE EXCEPTION 'FALHOU 5: encerrar pesquisa parou de funcionar'; END IF;
  RAISE NOTICE 'ok 5: sem resposta pode mudar, e encerrar continua';

  PERFORM set_config('request.jwt.claim.sub', 'b0000000-0000-0000-0000-000000000001', false);
  SELECT count(*) INTO v_n FROM public.pulse_responses;
  IF v_n <> 2 THEN RAISE EXCEPTION 'FALHOU 6: a pessoa deveria ver as 2 proprias, viu %', v_n; END IF;
  BEGIN
    PERFORM public.pulse_respostas_sem_autor('50000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'FALHOU 7: colaborador leu o resultado';
  EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok 6-7: colaborador ve so as proprias';
  END;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF has_function_privilege('anon', 'public.pulse_respostas_sem_autor(uuid)', 'execute') THEN
    RAISE EXCEPTION 'FALHOU 8: anon executa'; END IF;
  RAISE NOTICE 'ok 8: sem login nao executa';
END $$;

\ir ../../supabase/rollbacks/20261304093000_pesquisa_rapida_anonima_de_verdade.down.sql
DO $$ BEGIN
  IF to_regprocedure('public.pulse_respostas_sem_autor(uuid)') IS NOT NULL
     OR (SELECT count(*) FROM pg_policy WHERE polrelid = 'public.pulse_responses'::regclass) <> 3 THEN
    RAISE EXCEPTION 'FALHOU 9: desfazer'; END IF;
  RAISE NOTICE 'ok 9: desfazer';
END $$;
\echo TODOS OS CASOS PASSARAM
