-- Exclusão lógica: guarda, lista, restaura e barra massa/esvaziamento.
-- scripts/db-tests/rodar.sh supabase/migrations/20261301100000_exclusao_logica_com_trilha.sql \
--                           scripts/db-tests/exclusao-logica.sql esquema-exclusao-logica.sql
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.confere(ok boolean, nome text) RETURNS void LANGUAGE plpgsql AS
  $$BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', nome; END IF; RAISE NOTICE 'ok: %', nome; END$$;
CREATE FUNCTION pg_temp.barra(q text, trecho text, nome text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE q; EXCEPTION WHEN OTHERS THEN
    IF upper(SQLERRM) LIKE '%' || upper(trecho) || '%' THEN RAISE NOTICE 'ok: %', nome; RETURN; END IF;
    RAISE EXCEPTION 'FALHOU: % (outro erro: %)', nome, SQLERRM;
  END;
  RAISE EXCEPTION 'FALHOU: % (não barrou)', nome;
END$$;

SELECT pg_temp.confere(public.aplicar_trilha_exclusao() = 0, 'segunda passada não duplica gatilho');
INSERT INTO public.profiles VALUES ('00000000-0000-0000-0000-00000000000a', 'Ana Admin');
INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-0000-0000-00000000000a', 'admin'),
  ('00000000-0000-0000-0000-00000000000b', 'manager');
INSERT INTO public.sales_campaigns (id, name) VALUES ('00000000-0000-0000-0000-0000000000c1', 'Natal'),
  ('00000000-0000-0000-0000-0000000000c2', 'Páscoa');
INSERT INTO public.campaign_teams (campaign_id, name)
  SELECT '00000000-0000-0000-0000-0000000000c1', 'time ' || g FROM generate_series(1, 3) g;
INSERT INTO public.quiz_options (question_id) VALUES (1), (1);
INSERT INTO public.opinions (title, user_id) VALUES ('desabafo', '00000000-0000-0000-0000-00000000000b');
INSERT INTO public.external_api_keys (name, key_hash) VALUES ('integração', 'abc123');

SET t.role = 'authenticated';
SET t.uid = '00000000-0000-0000-0000-00000000000b';
SET ROLE authenticated;
SELECT pg_temp.barra('DELETE FROM public.sales_campaigns', 'massa', 'exclusão em massa barrada');
SELECT pg_temp.barra('SELECT * FROM public.registros_excluidos', 'permission denied', 'sem leitura direta');
SELECT pg_temp.barra('SELECT * FROM public.listar_registros_excluidos()', 'Sem permiss', 'gestor não lista');
SELECT pg_temp.barra('SELECT public.restaurar_registro_excluido(1)', 'Sem permiss', 'gestor não restaura');
DELETE FROM public.sales_campaigns WHERE name = 'Natal';
DELETE FROM public.quiz_options WHERE question_id = 1;
DELETE FROM public.opinions;
DELETE FROM public.external_api_keys;
SET t.uid = '00000000-0000-0000-0000-00000000000a';
SELECT pg_temp.confere((SELECT count(*) = 3 FROM public.listar_registros_excluidos('campaign_teams') WHERE em_cascata), 'cascata guardada');
SELECT pg_temp.confere((SELECT rotulo = '' AND excluido_por_nome = 'Anônimo' AND registro_id IS NULL
  FROM public.listar_registros_excluidos('opinions')), 'opinião continua anônima');
SELECT pg_temp.confere((SELECT NOT restauravel FROM public.listar_registros_excluidos('external_api_keys')), 'credencial não se restaura');
SELECT pg_temp.confere(public.restaurar_registro_excluido(
  (SELECT id FROM public.listar_registros_excluidos('sales_campaigns'))) = 4, 'restaura campanha com os 3 times');
SELECT pg_temp.confere((SELECT count(*) = 3 FROM public.campaign_teams), 'times voltaram');
RESET ROLE;
SELECT pg_temp.confere((SELECT dados::text NOT LIKE '%abc123%' AND dados->>'name' = 'integração'
  FROM public.registros_excluidos WHERE tabela = 'external_api_keys'), 'segredo não fica na trilha');
SELECT pg_temp.barra('DELETE FROM public.registros_excluidos', 'não pode ser alterada', 'trilha não se apaga');
SELECT pg_temp.barra('UPDATE public.registros_excluidos SET lote = 0', 'não pode ser alterada', 'trilha não se altera');
SELECT pg_temp.barra('TRUNCATE public.sales_campaigns CASCADE', 'ESVAZIA', 'esvaziar a tabela barrado');
-- O gatilho de statement zera a conta a cada comando: exclusões de tabelas
-- diferentes na mesma transação são registros separados.
INSERT INTO public.opinions (title) VALUES ('desabafo novo');
BEGIN;
DELETE FROM public.campaign_teams WHERE name = 'time 1';
DELETE FROM public.opinions WHERE title = 'desabafo novo';
COMMIT;
SELECT pg_temp.confere((SELECT count(*) = 1 FROM public.registros_excluidos WHERE tabela = 'opinions'
  AND dados->>'title' = 'desabafo novo'), 'tabelas diferentes na mesma transação');
-- Tabela tecnica que guarda segredo: o descarte legitimo apaga, mas a copia vai
-- sem o valor do desafio (sem_conteudo = true). Prova viva do ajuste da E183.
INSERT INTO public.webauthn_challenges (id, user_id, challenge, created_at, expires_at)
  VALUES ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000a',
          'desafio-secreto-xyz', now() - interval '30 days', now() - interval '29 days');
SELECT public.descartar_registro_tecnico('webauthn_challenges', interval '1 day', 10);
SELECT pg_temp.confere((SELECT count(*) = 1 FROM public.registros_excluidos WHERE tabela = 'webauthn_challenges'),
  'desafio apagado deixou trilha');
SELECT pg_temp.confere((SELECT sem_conteudo AND dados::text NOT LIKE '%desafio-secreto-xyz%'
  AND dados->>'id' = '00000000-0000-0000-0000-0000000000d1'
  FROM public.registros_excluidos WHERE tabela = 'webauthn_challenges'), 'copia do desafio vai sem o valor');
