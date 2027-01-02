-- E338: a resposta da porta indicadores-360 no formato que o coletor do Promo 360 aceita.
-- Só em banco descartável com a estrutura real, como supabase_admin. Termina em ROLLBACK.
-- A estreia é recuada dentro da transação para existirem itens antes de 2027-01-05.
\set ON_ERROR_STOP on
BEGIN;

SELECT replace(pg_get_functiondef('public.indicadores_360_gifts(text)'::regprocedure),
               $$DATE '2027-01-05'$$, $$DATE '2026-12-01'$$) \gexec

-- dados fictícios: "a" tem vínculo com o DP, "b" não tem
SET LOCAL session_replication_role = replica;
INSERT INTO public.indicadores_360_chaves(nome, chave_hash)
VALUES ('prova', encode(extensions.digest('chave-ficticia-de-prova-e338-0000000000', 'sha256'), 'hex'));
INSERT INTO public.colaborador_vinculo(dp_colaborador_id, user_id)
VALUES ('d0000000-0000-4000-8000-0000000000aa', 'a0000000-0000-4000-8000-0000000000aa');
INSERT INTO public.custom_quests(id, title, description, deadline_days, created_by)
VALUES ('c0000000-0000-4000-8000-0000000000aa', 'ficticia', 'ficticia', 1, 'a0000000-0000-4000-8000-0000000000aa');
INSERT INTO public.quest_assignments(quest_id, user_id, started_at, completed_at)
SELECT 'c0000000-0000-4000-8000-0000000000aa', u::uuid, now() - interval '3 hours', now() - interval '1 hour'
  FROM unnest(ARRAY['a0000000-0000-4000-8000-0000000000aa', 'a0000000-0000-4000-8000-0000000000bb']) u;
INSERT INTO public.quest_assignments(quest_id, user_id, started_at)
VALUES ('c0000000-0000-4000-8000-0000000000aa', 'a0000000-0000-4000-8000-0000000000aa', now() - interval '10 days');
SET LOCAL session_replication_role = origin;

DO $prova$
DECLARE
  j jsonb;
  n integer;
BEGIN
  BEGIN
    PERFORM public.indicadores_360_gifts('chave-errada');
    RAISE EXCEPTION 'E338: aceitou chave errada';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- o formato não pode depender do fuso de quem chama
  SET LOCAL timezone TO 'UTC';
  j := public.indicadores_360_gifts('chave-ficticia-de-prova-e338-0000000000');

  IF j->>'gerado_em' !~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d-03:00$'
     OR j->>'sinal_de_vida' !~ '-03:00$' THEN
    RAISE EXCEPTION 'E338: fuso fora do formato: % / %', j->>'gerado_em', j->>'sinal_de_vida';
  END IF;

  SELECT count(*) INTO n FROM jsonb_array_elements(j->'itens') i
   WHERE coalesce(i->>'referencia_abrir', '') !~ '^https://task-gifts-v2\.vercel\.app/(minhas-missoes|feed|trails)$';
  IF jsonb_array_length(j->'itens') = 0 OR n > 0 THEN
    RAISE EXCEPTION 'E338: sem itens ou % link(s) fora do endereço publicado', n;
  END IF;

  -- pessoa é a chave do DP; o id interno não sai
  SELECT count(*) INTO n FROM jsonb_array_elements(j->'itens') i
   WHERE i#>>'{recorte,pessoa}' IS NOT NULL
     AND i#>>'{recorte,pessoa}' <> 'd0000000-0000-4000-8000-0000000000aa';
  IF n > 0 THEN
    RAISE EXCEPTION 'E338: % item(ns) com pessoa que não é a chave do DP', n;
  END IF;

  -- quem não tem vínculo conta só no total
  IF (SELECT (i->>'valor')::int FROM jsonb_array_elements(j->'itens') i
       WHERE i->>'codigo' = 'P10.F5.I01' AND i#>>'{recorte,pessoa}' IS NULL AND i#>>'{recorte,setor}' IS NULL) IS DISTINCT FROM 2
     OR (SELECT (i->>'valor')::int FROM jsonb_array_elements(j->'itens') i
       WHERE i->>'codigo' = 'P10.F5.I01' AND i#>>'{recorte,pessoa}' IS NOT NULL) IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'E338: total ou parcela por pessoa errados: %', j->'itens';
  END IF;

  -- atrasadas não podem ter a mesma chave das abertas (o coletor descartaria)
  SELECT count(*) - count(DISTINCT (i->>'codigo', i->'recorte', i->'periodo')) INTO n
    FROM jsonb_array_elements(j->'itens') i;
  IF n <> 0 OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(j->'itens') i WHERE i#>>'{recorte,etapa}' = 'atrasadas') THEN
    RAISE EXCEPTION 'E338: chaves repetidas (%) ou atrasadas ausente', n;
  END IF;

  RAISE NOTICE 'E338 ok: % itens no formato do coletor', jsonb_array_length(j->'itens');
END
$prova$;

ROLLBACK;
