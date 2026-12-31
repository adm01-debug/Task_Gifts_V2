-- Prova da 20261304094000. Rodar: scripts/db-tests/rodar.sh scripts/db-tests/aviso-de-clima.sql
\set ON_ERROR_STOP on
INSERT INTO public.profiles VALUES
  ('b0000000-0000-0000-0000-000000000001', 'confirmed'), ('b0000000-0000-0000-0000-000000000002', 'confirmed');
INSERT INTO public.climate_surveys (id, title, starts_at, ends_at, status) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'Clima', now() - interval '1 day', now() + interval '2 days', 'active');
INSERT INTO public.climate_survey_responses VALUES
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002');
DO $$ DECLARE v_n int; BEGIN
  v_n := public.send_climate_survey_reminders();
  IF v_n <> 1 THEN RAISE EXCEPTION 'FALHOU 1: avisou % pessoas', v_n; END IF;
  IF (SELECT array_agg(url) FROM public.push_de_teste) <> ARRAY['/clima'] THEN
    RAISE EXCEPTION 'FALHOU 2: push foi para %', (SELECT array_agg(url) FROM public.push_de_teste); END IF;
  IF (SELECT message FROM public.notifications) !~ 'fica aberta até .*horário de Brasília.* e é anônima\.$' THEN
    RAISE EXCEPTION 'FALHOU 2b: %', (SELECT message FROM public.notifications); END IF;
  IF public.send_climate_survey_reminders() <> 0 THEN RAISE EXCEPTION 'FALHOU 3: repetiu no mesmo dia'; END IF;
  IF has_function_privilege('authenticated', 'public.send_climate_survey_reminders()', 'execute') THEN
    RAISE EXCEPTION 'FALHOU 4: usuario comum dispara avisos'; END IF;
  RAISE NOTICE 'ok 1-4: so quem falta, abre /clima, uma vez por dia, so o servidor dispara';
END $$;
\ir ../../supabase/rollbacks/20261304094000_aviso_de_clima_abre_a_pesquisa.down.sql
DO $$ BEGIN
  DELETE FROM public.notifications; DELETE FROM public.push_de_teste;
  PERFORM public.send_climate_survey_reminders();
  IF (SELECT url FROM public.push_de_teste) <> '/' THEN RAISE EXCEPTION 'FALHOU 5: desfazer'; END IF;
  RAISE NOTICE 'ok 5: desfazer (e o defeito original reaparece)';
END $$;
\echo TODOS OS CASOS PASSARAM
