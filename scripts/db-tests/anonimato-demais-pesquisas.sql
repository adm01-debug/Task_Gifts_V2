-- Prova da 20261304095000. Rodar: scripts/db-tests/rodar.sh scripts/db-tests/anonimato-demais-pesquisas.sql
\set ON_ERROR_STOP on
\set admin 'a0000000-0000-0000-0000-000000000001'
\set gestor 'a0000000-0000-0000-0000-000000000002'
\set autor 'b0000000-0000-0000-0000-000000000001'
INSERT INTO public.user_roles VALUES (:'admin', 'admin'), (:'gestor', 'manager');
INSERT INTO public.engagement_answers (user_id, normalized_score) VALUES (:'autor', 3);
INSERT INTO public.opinions (id, sender_id, recipient_type, content, is_anonymous) VALUES
  ('c0000000-0000-0000-0000-000000000001', :'autor', 'manager', 'anonima', true),
  ('c0000000-0000-0000-0000-000000000002', :'autor', 'manager', 'identificada', false);
INSERT INTO public.opinion_responses (opinion_id, responder_id, content, is_internal) VALUES
  ('c0000000-0000-0000-0000-000000000001', :'gestor', 'publica', false),
  ('c0000000-0000-0000-0000-000000000001', :'gestor', 'interna', true);
INSERT INTO public.enps_surveys (id, title, is_anonymous) VALUES
  ('e0000000-0000-0000-0000-000000000001', 'anonima', true), ('e0000000-0000-0000-0000-000000000002', 'identificada', false),
  ('e0000000-0000-0000-0000-000000000003', 'sem resposta', true);
INSERT INTO public.enps_responses (survey_id, user_id, score, category, created_at) VALUES
  ('e0000000-0000-0000-0000-000000000001', :'autor', 9, 'promoter', '2026-12-30 17:23:45+00'),
  ('e0000000-0000-0000-0000-000000000002', :'autor', 3, 'detractor', '2026-12-30 17:23:45+00');

SET ROLE authenticated;
DO $$
DECLARE v uuid; n int; t timestamptz;
BEGIN
  FOREACH v IN ARRAY ARRAY['a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002']::uuid[] LOOP
    PERFORM set_config('request.jwt.claim.sub', v::text, false);
    IF EXISTS (SELECT 1 FROM public.engagement_answers) THEN RAISE EXCEPTION 'FALHOU 1: gestao leu a pesquisa continua'; END IF;
    IF (SELECT string_agg(content, ',') FROM public.opinions) IS DISTINCT FROM 'identificada' THEN
      RAISE EXCEPTION 'FALHOU 2: gestao deveria ver so a identificada'; END IF;
    IF (SELECT count(*) FROM public.opinion_responses WHERE content <> 'nova') <> 2 THEN RAISE EXCEPTION 'FALHOU 3: quem trata perdeu as respostas'; END IF;
    INSERT INTO public.opinion_responses (opinion_id, responder_id, content, is_internal)
      VALUES ('c0000000-0000-0000-0000-000000000001', v, 'nova', true);
    INSERT INTO public.opinion_tags (opinion_id, tag) VALUES ('c0000000-0000-0000-0000-000000000001', 'x');
  END LOOP;
  RAISE NOTICE 'ok 1-3: autor escondido, e quem trata responde e etiqueta a anonima';

  PERFORM set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000001', false);
  SELECT count(*) INTO n FROM public.enps_responses;
  IF n <> 1 THEN RAISE EXCEPTION 'FALHOU 4: admin leu % linhas de eNPS, esperado 1 (identificada)', n; END IF;
  SELECT created_at INTO t FROM public.enps_respostas('e0000000-0000-0000-0000-000000000001') WHERE score = 9;
  IF t IS DISTINCT FROM '2026-12-30 03:00:00+00'::timestamptz THEN RAISE EXCEPTION 'FALHOU 5: hora na anonima: %', t; END IF;
  SELECT created_at INTO t FROM public.enps_respostas('e0000000-0000-0000-0000-000000000002');
  IF t IS DISTINCT FROM '2026-12-30 17:23:45+00'::timestamptz THEN RAISE EXCEPTION 'FALHOU 6: %', t; END IF;
  RAISE NOTICE 'ok 4-6: eNPS anonimo sem autor e so com o dia';

  BEGIN
    UPDATE public.enps_surveys SET is_anonymous = false WHERE id = 'e0000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'FALHOU 7: eNPS respondido virou identificado';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.enps_surveys SET is_anonymous = false WHERE id = 'e0000000-0000-0000-0000-000000000003';
  BEGIN
    UPDATE public.opinions SET is_anonymous = false;   -- sem WHERE: nao passa pela policy de leitura
    RAISE EXCEPTION 'FALHOU 8: opiniao anonima virou identificada';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'ok 7-8: anonimato prometido nao volta atras';

  PERFORM set_config('request.jwt.claim.sub', 'b0000000-0000-0000-0000-000000000001', false);
  IF (SELECT count(*) FROM public.opinions) <> 2 THEN RAISE EXCEPTION 'FALHOU 9: autor perdeu as proprias'; END IF;
  IF (SELECT string_agg(content, ',') FROM public.opinion_responses) IS DISTINCT FROM 'publica' THEN
    RAISE EXCEPTION 'FALHOU 10: autor leu a nota interna'; END IF;
  BEGIN PERFORM public.enps_respostas('e0000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'FALHOU 11: colaborador leu o eNPS';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'ok 9-11: autor ve as suas, sem nota interna; colaborador nao le o eNPS';
END $$;
RESET ROLE;
\ir ../../supabase/rollbacks/20261304095000_anonimato_em_opinioes_engajamento_e_enps.down.sql
DO $$ BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000001', false);
  SET LOCAL ROLE authenticated;
  IF (SELECT count(*) FROM public.opinions) <> 2 OR (SELECT count(*) FROM public.enps_responses) <> 2
     OR (SELECT count(*) FROM public.engagement_answers) <> 1 THEN RAISE EXCEPTION 'FALHOU 12: desfazer'; END IF;
  RAISE NOTICE 'ok 12: desfazer';
END $$;
\echo TODOS OS CASOS PASSARAM
