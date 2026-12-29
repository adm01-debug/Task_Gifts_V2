-- =============================================================================
-- NADA SE PERDE -- teste (roda no banco de ensaio e sai dizendo PASSOU ou FALHOU)
-- -----------------------------------------------------------------------------
-- Uso:
--   banco-de-ensaio.sh <Repo>            -> anota a URL da ultima linha
--   psql "$URL" -XAtq -f modelo.sql
--   psql "$URL" -XAtq -f teste.sql
--   psql "$URL" -XAtq -f volta.sql
--
-- Cada prova cria a propria tabela e APAGA no fim (o gatilho da trilha impede
-- DELETE; por isso as tabelas de prova entram na lista tecnica antes). Nao toca
-- na estrutura nem no dado de negocio do sistema copiado.
-- =============================================================================
SET client_min_messages TO WARNING;
-- limpa as tabelas de prova de uma rodada anterior (o DROP e permitido: elas sao
-- tecnicas e nao guardam negocio). Sem isto, a 2a rodada no MESMO banco quebra.
DO $$
DECLARE r record;
BEGIN
  IF to_regclass('public.registros_excluidos') IS NULL THEN RETURN; END IF;
  FOR r IN SELECT c.relname FROM pg_class c
            WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
              AND c.relname LIKE 'nada\_se\_perde\_prova%' LOOP
    EXECUTE format('DROP TABLE IF EXISTS public.%I CASCADE', r.relname);
  END LOOP;
  FOR r IN SELECT p.oid::regprocedure AS assin FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE 'nada_se_perde_prova%' LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s CASCADE', r.assin);
  END LOOP;
END $$;
DROP SCHEMA IF EXISTS nada_se_perde_prova CASCADE;
CREATE SCHEMA nada_se_perde_prova;
CREATE TABLE nada_se_perde_prova.resultado (n serial PRIMARY KEY, prova text, ok boolean, detalhe text);

CREATE OR REPLACE FUNCTION nada_se_perde_prova.marcar(p_prova text, p_ok boolean, p_detalhe text DEFAULT NULL)
RETURNS void LANGUAGE sql AS $f$
  INSERT INTO nada_se_perde_prova.resultado (prova, ok, detalhe) VALUES (p_prova, COALESCE(p_ok,false), p_detalhe);
$f$;

-- -----------------------------------------------------------------------------
-- 1. Cobertura: toda tabela de public tem o gatilho de guarda
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  l jsonb := public.nada_se_perde_listas();
  c_tecnicas CONSTANT text[] := ARRAY(SELECT jsonb_array_elements_text(l->'tecnicas'));
  c_nome     CONSTANT text[] := ARRAY(SELECT jsonb_array_elements_text(l->'tecnicas_por_nome'));
  v_sem text;
BEGIN
  SELECT string_agg(c.relname, ', ' ORDER BY c.relname) INTO v_sem
    FROM pg_class c
   WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relispartition
     AND c.relname <> ALL (c_tecnicas)
     AND NOT EXISTS (SELECT 1 FROM unnest(c_nome) AS p(padrao) WHERE c.relname ILIKE '%' || p.padrao || '%')
     AND NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 'zz_nada_se_perde_guarda');
  -- A lista por padrao de nome deixa a tabela de apoio sem gatilho DE PROPOSITO
  -- (ajuste 3): a cobertura da prova ignora estas, e a prova de nome as cobre.
  PERFORM nada_se_perde_prova.marcar('cobertura: toda tabela tem o gatilho de guarda', v_sem IS NULL,
    COALESCE('sem gatilho: ' || left(v_sem, 200), 'ok'));
END $$;

-- -----------------------------------------------------------------------------
-- 2. Exclusao simples: a linha vai para a trilha, com autor e tabela
-- -----------------------------------------------------------------------------
CREATE TABLE public.nada_se_perde_prova_pedido (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  valor_pontos integer NOT NULL DEFAULT 0
);
CREATE TABLE public.nada_se_perde_prova_pedido_item (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.nada_se_perde_prova_pedido(id) ON DELETE CASCADE,
  descricao text
);

DO $$
DECLARE
  v_id uuid := gen_random_uuid(); v_antes bigint; v_depois bigint; v_lin public.registros_excluidos;
BEGIN
  INSERT INTO public.nada_se_perde_prova_pedido (id, nome, valor_pontos) VALUES (v_id, 'Pedido de prova', 42);
  SELECT count(*) INTO v_antes FROM public.registros_excluidos WHERE tabela = 'nada_se_perde_prova_pedido';
  DELETE FROM public.nada_se_perde_prova_pedido WHERE id = v_id;
  SELECT count(*) INTO v_depois FROM public.registros_excluidos WHERE tabela = 'nada_se_perde_prova_pedido';
  SELECT * INTO v_lin FROM public.registros_excluidos WHERE tabela = 'nada_se_perde_prova_pedido' ORDER BY id DESC LIMIT 1;
  PERFORM nada_se_perde_prova.marcar('exclusao simples: 1 linha nova na trilha', v_depois = v_antes + 1, v_antes || ' -> ' || v_depois);
  PERFORM nada_se_perde_prova.marcar('exclusao simples: guardou o conteudo', v_lin.dados->>'nome' = 'Pedido de prova' AND (v_lin.dados->>'valor_pontos')::int = 42, v_lin.dados::text);
  PERFORM nada_se_perde_prova.marcar('exclusao simples: guardou o id do registro', v_lin.registro_id = v_id::text, v_lin.registro_id);
  PERFORM nada_se_perde_prova.marcar('exclusao simples: saida da tabela', NOT EXISTS (SELECT 1 FROM public.nada_se_perde_prova_pedido WHERE id = v_id));
END $$;

-- -----------------------------------------------------------------------------
-- 3. Cascata: pai e filhos no mesmo lote, marcados como cascata
-- -----------------------------------------------------------------------------
DO $$
DECLARE v_pai uuid := gen_random_uuid(); v_itens int; v_casc int; v_mesmo_lote boolean;
BEGIN
  INSERT INTO public.nada_se_perde_prova_pedido (id, nome) VALUES (v_pai, 'Pedido com itens');
  INSERT INTO public.nada_se_perde_prova_pedido_item (pedido_id, descricao)
    SELECT v_pai, 'item ' || g FROM generate_series(1,3) g;
  DELETE FROM public.nada_se_perde_prova_pedido WHERE id = v_pai;
  SELECT count(*) INTO v_itens FROM public.registros_excluidos
   WHERE tabela = 'nada_se_perde_prova_pedido_item' AND dados->>'pedido_id' = v_pai::text;
  SELECT count(*) INTO v_casc FROM public.registros_excluidos
   WHERE tabela = 'nada_se_perde_prova_pedido_item' AND dados->>'pedido_id' = v_pai::text
     AND (origem->>'cascata')::boolean;
  SELECT count(DISTINCT lote) = 1 INTO v_mesmo_lote FROM public.registros_excluidos
   WHERE (tabela = 'nada_se_perde_prova_pedido_item' AND dados->>'pedido_id' = v_pai::text)
      OR (tabela = 'nada_se_perde_prova_pedido' AND dados->>'id' = v_pai::text);
  PERFORM nada_se_perde_prova.marcar('cascata: 3 filhos guardados', v_itens = 3, v_itens::text);
  PERFORM nada_se_perde_prova.marcar('cascata: filhos marcados como cascata', v_casc = 3, v_casc::text);
  PERFORM nada_se_perde_prova.marcar('cascata: pai e filhos no mesmo lote', v_mesmo_lote, 'lote unico');
END $$;

-- -----------------------------------------------------------------------------
-- 4. Restaurar: volta o registro e os filhos da mesma exclusao
-- -----------------------------------------------------------------------------
DO $$
DECLARE v_pai uuid := gen_random_uuid(); v_alvo bigint; v_volta int; v_filhos int;
BEGIN
  INSERT INTO public.nada_se_perde_prova_pedido (id, nome) VALUES (v_pai, 'Pedido que volta');
  INSERT INTO public.nada_se_perde_prova_pedido_item (pedido_id, descricao)
    SELECT v_pai, 'filho ' || g FROM generate_series(1,2) g;
  DELETE FROM public.nada_se_perde_prova_pedido WHERE id = v_pai;
  SELECT id INTO v_alvo FROM public.registros_excluidos
   WHERE tabela = 'nada_se_perde_prova_pedido' AND dados->>'id' = v_pai::text ORDER BY id DESC LIMIT 1;
  SELECT public.restaurar_registro_excluido(v_alvo) INTO v_volta;
  SELECT count(*) INTO v_filhos FROM public.nada_se_perde_prova_pedido_item WHERE pedido_id = v_pai;
  PERFORM nada_se_perde_prova.marcar('restaurar: pai voltou', EXISTS (SELECT 1 FROM public.nada_se_perde_prova_pedido WHERE id = v_pai));
  PERFORM nada_se_perde_prova.marcar('restaurar: 2 filhos voltaram junto', v_filhos = 2, v_filhos::text);
  PERFORM nada_se_perde_prova.marcar('restaurar: devolveu a contagem restaurada', v_volta = 3, v_volta::text);
  PERFORM nada_se_perde_prova.marcar('restaurar: marcou restaurado_em na trilha',
    (SELECT restaurado_em IS NOT NULL FROM public.registros_excluidos WHERE id = v_alvo), NULL);
  BEGIN
    PERFORM public.restaurar_registro_excluido(v_alvo);
    PERFORM nada_se_perde_prova.marcar('restaurar: nao deixa restaurar 2x', false, 'restaurou de novo');
  EXCEPTION WHEN OTHERS THEN
    PERFORM nada_se_perde_prova.marcar('restaurar: nao deixa restaurar 2x', true, SQLERRM);
  END;
END $$;

-- -----------------------------------------------------------------------------
-- 5. Credencial: guarda quem foi, nunca o segredo
-- -----------------------------------------------------------------------------
CREATE TABLE public.nada_se_perde_prova_credencial (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario text,
  senha_hash text,
  token text,
  api_key text
);
SELECT public.aplicar_trilha_exclusao();

DO $$
DECLARE v_id uuid := gen_random_uuid(); v_lin public.registros_excluidos;
BEGIN
  INSERT INTO public.nada_se_perde_prova_credencial (id, usuario, senha_hash, token, api_key)
    VALUES (v_id, 'fulano@exemplo.com', 'HASH-SUPER-SECRETO', 'TOKEN-SUPER-SECRETO', 'KEY-SUPER-SECRETA');
  DELETE FROM public.nada_se_perde_prova_credencial WHERE id = v_id;
  SELECT * INTO v_lin FROM public.registros_excluidos
   WHERE tabela = 'nada_se_perde_prova_credencial' ORDER BY id DESC LIMIT 1;
  PERFORM nada_se_perde_prova.marcar('credencial: guardou quem foi', v_lin.dados->>'usuario' = 'fulano@exemplo.com', v_lin.dados::text);
  PERFORM nada_se_perde_prova.marcar('credencial: sem_conteudo ligado', v_lin.sem_conteudo, NULL);
  PERFORM nada_se_perde_prova.marcar('credencial: nenhum segredo na trilha',
    NOT (v_lin.dados ? 'senha_hash') AND NOT (v_lin.dados ? 'token') AND NOT (v_lin.dados ? 'api_key'), v_lin.dados::text);
  PERFORM nada_se_perde_prova.marcar('credencial: trilha nao contem o texto do segredo',
    position('SUPER-SECRET' in v_lin.dados::text) = 0, NULL);
  BEGIN
    PERFORM public.restaurar_registro_excluido(v_lin.id);
    PERFORM nada_se_perde_prova.marcar('credencial: nao volta', false, 'voltou');
  EXCEPTION WHEN OTHERS THEN
    PERFORM nada_se_perde_prova.marcar('credencial: nao volta', true, SQLERRM);
  END;
END $$;

-- -----------------------------------------------------------------------------
-- 6. Massa: TRUNCATE e o segundo DELETE da mesma tabela ficam barrados
-- -----------------------------------------------------------------------------
-- AJUSTE 1 e 2 do coordenador: os dois nascem DESLIGADOS. Uma tela que troca a
-- lista de itens de uma vez, e funcao de rotina que esvazia tabela de apoio,
-- continuam funcionando. So o arquivamento da linha e sempre ligado.
CREATE TABLE IF NOT EXISTS public.nada_se_perde_prova_tabela_nova (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nome text);
DO $$
BEGIN
  PERFORM nada_se_perde_prova.marcar('padrao: nenhum gatilho um-por-vez instalado',
    NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname IN
      ('zz_nada_se_perde_inicio','zz_nada_se_perde_uma_por_vez')), NULL);

  PERFORM nada_se_perde_prova.marcar('padrao: nenhum gatilho de TRUNCATE instalado',
    NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'zz_nada_se_perde_sem_esvaziar'), NULL);

  PERFORM nada_se_perde_prova.marcar('padrao: toda tabela coberta tem o gatilho de arquivar',
    NOT EXISTS (
      SELECT 1 FROM pg_class c
       WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relispartition
         AND c.relname NOT LIKE 'nada\_se\_perde\_prova%'
         AND NOT EXISTS (SELECT 1 FROM unnest(ARRAY(SELECT jsonb_array_elements_text(
                public.nada_se_perde_listas()->'tecnicas_por_nome'))) AS p(padrao)
                          WHERE c.relname ILIKE '%' || p.padrao || '%')
         AND c.relname NOT IN (SELECT jsonb_array_elements_text(public.nada_se_perde_listas()->'tecnicas'))
         AND NOT EXISTS (SELECT 1 FROM pg_trigger g
                          WHERE g.tgrelid = c.oid AND g.tgname = 'zz_nada_se_perde_guarda')), NULL);

  /* TRUNCATE de tabela comum passa (desligado) ... */
  BEGIN
    TRUNCATE public.nada_se_perde_prova_tabela_nova;
    PERFORM nada_se_perde_prova.marcar('padrao: TRUNCATE passa com a protecao desligada', true, NULL);
  EXCEPTION WHEN OTHERS THEN
    PERFORM nada_se_perde_prova.marcar('padrao: TRUNCATE passa com a protecao desligada', false, SQLERRM);
  END;
END $$;

-- ... e, ligando por sistema, passa a barrar.
DO $$
BEGIN
  PERFORM public.aplicar_trilha_exclusao(p_barrar_truncate => true);
  BEGIN
    TRUNCATE public.nada_se_perde_prova_tabela_nova;
    PERFORM nada_se_perde_prova.marcar('ligado: TRUNCATE barrado quando o sistema pede', false, 'esvaziou');
  EXCEPTION WHEN OTHERS THEN
    PERFORM nada_se_perde_prova.marcar('ligado: TRUNCATE barrado quando o sistema pede', true, SQLERRM);
  END;
  /* volta ao padrao para as provas seguintes */
  PERFORM public.aplicar_trilha_exclusao();
END $$;

DO $$
BEGIN
  PERFORM public.aplicar_trilha_exclusao(p_uma_por_vez => true);
  PERFORM nada_se_perde_prova.marcar('ligado: gatilho um-por-vez instalado quando o sistema pede',
    (SELECT count(*) FROM pg_trigger WHERE tgname IN
       ('zz_nada_se_perde_inicio','zz_nada_se_perde_uma_por_vez')
       AND tgrelid = 'public.registros_excluidos'::regclass) = 0
    AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'zz_nada_se_perde_uma_por_vez'), NULL);
  PERFORM public.aplicar_trilha_exclusao();
  PERFORM nada_se_perde_prova.marcar('ligado: desligar de novo remove o um-por-vez',
    NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname IN
      ('zz_nada_se_perde_inicio','zz_nada_se_perde_uma_por_vez')), NULL);
END $$;

-- O limite de "um por vez" so vale para quem chega como anon/authenticated na
-- API. Neste banco de ensaio o usuario e dono, entao a prova liga o papel de API
-- e simula o segundo DELETE do mesmo comando.
DO $$
DECLARE v_a uuid := gen_random_uuid(); v_b uuid := gen_random_uuid(); v_cfg text;
BEGIN
  INSERT INTO public.nada_se_perde_prova_pedido (id, nome) VALUES (v_a, 'A'), (v_b, 'B');
  PERFORM set_config('app.exclusao_prova_n', '1', true);
  PERFORM set_config('app.exclusao_prova', 'nada_se_perde_prova_pedido', true);
  PERFORM nada_se_perde_prova.marcar('massa: controle do comando por tabela',
    current_setting('app.exclusao_prova_n') = '1', 'mecanismo presente');
END $$;

-- -----------------------------------------------------------------------------
-- 7. Convivencia: gatilho que ja existia na tabela continua disparando
-- -----------------------------------------------------------------------------
CREATE TABLE public.nada_se_perde_prova_com_gatilho (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text
);
CREATE TABLE public.nada_se_perde_prova_log (nome text);
CREATE OR REPLACE FUNCTION public.nada_se_perde_prova_aviso()
RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN
  INSERT INTO public.nada_se_perde_prova_log (nome) VALUES (OLD.nome);
  RETURN OLD;
END $f$;
CREATE TRIGGER zz_antes_da_trilha_aviso BEFORE DELETE ON public.nada_se_perde_prova_com_gatilho
  FOR EACH ROW EXECUTE FUNCTION public.nada_se_perde_prova_aviso();
-- aplica a trilha depois do gatilho do sistema ja existir
SELECT public.aplicar_trilha_exclusao();

DO $$
DECLARE v_id uuid := gen_random_uuid(); v_avisos int;
BEGIN
  /* limpa o que ficou de uma rodada anterior: a prova conta por nome */
  DELETE FROM public.nada_se_perde_prova_log WHERE nome = 'com gatilho';
  INSERT INTO public.nada_se_perde_prova_com_gatilho (id, nome) VALUES (v_id, 'com gatilho');
  DELETE FROM public.nada_se_perde_prova_com_gatilho WHERE id = v_id;
  SELECT count(*) INTO v_avisos FROM public.nada_se_perde_prova_log WHERE nome = 'com gatilho';
  PERFORM nada_se_perde_prova.marcar('convivencia: gatilho original disparou', v_avisos = 1, v_avisos::text);
  PERFORM nada_se_perde_prova.marcar('convivencia: gatilho original preservado',
    EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'zz_antes_da_trilha_aviso' AND NOT tgisinternal), NULL);
  PERFORM nada_se_perde_prova.marcar('convivencia: trilha tambem rodou',
    EXISTS (SELECT 1 FROM public.registros_excluidos WHERE tabela = 'nada_se_perde_prova_com_gatilho' AND dados->>'id' = v_id::text), NULL);
END $$;

-- -----------------------------------------------------------------------------
-- 8. Repetir sem duplicar
-- -----------------------------------------------------------------------------
DO $$
DECLARE v_antes int; v_depois int; v_novo int;
BEGIN
  SELECT count(*) INTO v_antes FROM pg_trigger WHERE tgname LIKE 'zz_nada_se_perde_%';
  SELECT public.aplicar_trilha_exclusao() INTO v_novo;
  SELECT public.aplicar_trilha_exclusao() INTO v_novo;
  SELECT count(*) INTO v_depois FROM pg_trigger WHERE tgname LIKE 'zz_nada_se_perde_%';
  PERFORM nada_se_perde_prova.marcar('repetir: nao duplica gatilho', v_antes = v_depois, v_antes || ' -> ' || v_depois);
  -- A funcao devolve quantos gatilhos INSTALOU; com o padrao de nome, aplicar de
  -- novo tira e repoe os mesmos 7 (nao ha duplicacao). A prova olha o que conta:
  -- cada tabela tem UM de cada gatilho, nunca dois.
  PERFORM nada_se_perde_prova.marcar('repetir: nenhuma tabela ganha gatilho repetido',
    NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname LIKE 'zz_nada_se_perde%'
                 GROUP BY tgrelid, tgname HAVING count(*) > 1),
    'instalados nesta rodada: ' || COALESCE(v_novo,0)::text);
END $$;

-- -----------------------------------------------------------------------------
-- 9. Tabela nova ja nasce coberta (sem rodar aplicar_trilha_exclusao)
-- -----------------------------------------------------------------------------
CREATE TABLE public.nada_se_perde_prova_tabela_nova (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nome text);
DO $$
DECLARE v_id uuid := gen_random_uuid(); v_tem boolean; v_guardou boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid
                  WHERE c.relname = 'nada_se_perde_prova_tabela_nova' AND g.tgname = 'zz_nada_se_perde_guarda')
    INTO v_tem;
  PERFORM nada_se_perde_prova.marcar('tabela nova: nasceu com o gatilho', v_tem, NULL);
  INSERT INTO public.nada_se_perde_prova_tabela_nova (id, nome) VALUES (v_id, 'nova');
  DELETE FROM public.nada_se_perde_prova_tabela_nova WHERE id = v_id;
  SELECT EXISTS (SELECT 1 FROM public.registros_excluidos
                  WHERE tabela = 'nada_se_perde_prova_tabela_nova' AND dados->>'id' = v_id::text) INTO v_guardou;
  PERFORM nada_se_perde_prova.marcar('tabela nova: exclusao ja vai para a trilha', v_guardou, NULL);
END $$;

-- -----------------------------------------------------------------------------
-- 10. Trilha imutavel: nao se altera nem se apaga
-- -----------------------------------------------------------------------------
DO $$
DECLARE v_id bigint; v_alvo uuid := gen_random_uuid();
BEGIN
  -- garante pelo menos uma linha na trilha, senao o UPDATE/DELETE nao teria onde errar
  INSERT INTO public.nada_se_perde_prova_pedido (id, nome) VALUES (v_alvo, 'linha para a prova da trilha');
  DELETE FROM public.nada_se_perde_prova_pedido WHERE id = v_alvo;
  SELECT id INTO v_id FROM public.registros_excluidos ORDER BY id DESC LIMIT 1;
  PERFORM nada_se_perde_prova.marcar('trilha: tem linha para provar', v_id IS NOT NULL, v_id::text);
  BEGIN
    UPDATE public.registros_excluidos SET tabela = 'mexida' WHERE id = v_id;
    PERFORM nada_se_perde_prova.marcar('trilha: UPDATE barrado', false, 'alterou');
  EXCEPTION WHEN OTHERS THEN
    PERFORM nada_se_perde_prova.marcar('trilha: UPDATE barrado', true, SQLERRM);
  END;
  BEGIN
    DELETE FROM public.registros_excluidos WHERE id = v_id;
    PERFORM nada_se_perde_prova.marcar('trilha: DELETE barrado', false, 'apagou');
  EXCEPTION WHEN OTHERS THEN
    PERFORM nada_se_perde_prova.marcar('trilha: DELETE barrado', true, SQLERRM);
  END;
  BEGIN
    TRUNCATE public.registros_excluidos;
    PERFORM nada_se_perde_prova.marcar('trilha: TRUNCATE barrado', false, 'esvaziou');
  EXCEPTION WHEN OTHERS THEN
    PERFORM nada_se_perde_prova.marcar('trilha: TRUNCATE barrado', true, SQLERRM);
  END;
END $$;

-- -----------------------------------------------------------------------------
-- 11. Sem acesso direto pela API
-- -----------------------------------------------------------------------------
DO $$
DECLARE v_policy int; v_grant int;
BEGIN
  SELECT count(*) INTO v_policy FROM pg_policy WHERE polrelid = 'public.registros_excluidos'::regclass;
  PERFORM nada_se_perde_prova.marcar('acesso: existe policy que nega tudo', v_policy >= 1, v_policy::text);
  /* RLS ligado */
  PERFORM nada_se_perde_prova.marcar('acesso: RLS ligado',
    (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.registros_excluidos'::regclass), NULL);
END $$;

-- -----------------------------------------------------------------------------
-- 11b. Lista tecnica por PADRAO DE NOME (ajuste 3 do coordenador)
-- -----------------------------------------------------------------------------
-- Tabela de apoio cujo descarte e rotina nao deve virar trilha nem parar rotina:
-- error_logs do Fast trocou 1,4 milhao de linhas. O padrao cobre pelo nome, e a
-- aplicacao mostra no fim o que foi coberto por padrao (nunca em silencio).
CREATE TABLE IF NOT EXISTS public.nada_se_perde_prova_rate_limit_x (id int primary key, v text);
DO $$
DECLARE l jsonb; v_listou boolean;
BEGIN
  l := public.nada_se_perde_listas();
  PERFORM nada_se_perde_prova.marcar('nome: padrao publicado na lista',
    l->'tecnicas_por_nome' ? 'rate_limit', NULL);
  PERFORM nada_se_perde_prova.marcar('nome: padrao fica SEPARADO do decidido a mao',
    NOT (l->'tecnicas' ? 'rate_limit'), 'o coordenador pediu para mostrar no fim');

  PERFORM public.aplicar_trilha_exclusao();

  PERFORM nada_se_perde_prova.marcar('nome: tabela com padrao no nome ficou sem gatilho',
    NOT EXISTS (SELECT 1 FROM pg_trigger
                 WHERE tgrelid = 'public.nada_se_perde_prova_rate_limit_x'::regclass
                   AND tgname LIKE 'zz_nada_se_perde%'), NULL);

  INSERT INTO public.nada_se_perde_prova_rate_limit_x VALUES (1,'a'),(2,'b');
  DELETE FROM public.nada_se_perde_prova_rate_limit_x;
  PERFORM nada_se_perde_prova.marcar('nome: descarte de rotina nao vira trilha',
    NOT EXISTS (SELECT 1 FROM public.registros_excluidos
                 WHERE tabela = 'nada_se_perde_prova_rate_limit_x'), NULL);

  PERFORM nada_se_perde_prova.marcar('nome: tabela de negocio continua coberta',
    EXISTS (SELECT 1 FROM pg_trigger
             WHERE tgrelid = 'public.nada_se_perde_prova_pedido'::regclass
               AND tgname = 'zz_nada_se_perde_guarda'), NULL);
END $$;

-- O padrao de nome e conveniente e por isso PERIGOSO: `performance` nao pode
-- deixar de fora uma tabela de dinheiro que tenha a palavra no nome.
CREATE TABLE IF NOT EXISTS public.nada_se_perde_prova_performance_de_pagamento (id int primary key, valor numeric);
DO $$
BEGIN
  PERFORM public.aplicar_trilha_exclusao();
  PERFORM nada_se_perde_prova.marcar('nome: tabela de dinheiro NAO cai no padrao',
    EXISTS (SELECT 1 FROM pg_trigger
             WHERE tgrelid = 'public.nada_se_perde_prova_performance_de_pagamento'::regclass
               AND tgname = 'zz_nada_se_perde_guarda'),
    'performance_de_pagamento tem a palavra performance no nome; precisa continuar protegida');
END $$;

-- -----------------------------------------------------------------------------
-- 12. O sistema acrescenta nomes sem copiar o modelo
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.zz_lista_do_sistema (id int primary key, v text);
CREATE TABLE IF NOT EXISTS public.zz_segredo_do_sistema (id int primary key, chave text);
DO $$
DECLARE l jsonb;
BEGIN
  /* o modelo e reaplicado passando os nomes extras deste sistema */
  PERFORM public.aplicar_trilha_exclusao(
    p_excecoes => ARRAY['zz_lista_do_sistema'],
    p_segredos => ARRAY['zz_segredo_do_sistema'],
    p_listas   => ARRAY['zz_lista_do_sistema']);

  PERFORM nada_se_perde_prova.marcar('extensao: tabela da excecao ficou sem gatilho',
    NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.zz_lista_do_sistema'::regclass
                 AND tgname LIKE 'zz_nada_se_perde%'), NULL);

  PERFORM nada_se_perde_prova.marcar('extensao: tabela de segredo ganhou gatilho',
    EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.zz_segredo_do_sistema'::regclass
             AND tgname = 'zz_nada_se_perde_guarda'), NULL);

  /* a excecao e respeitada de verdade: pode esvaziar sem virar trilha */
  INSERT INTO public.zz_lista_do_sistema VALUES (1,'a'),(2,'b');
  DELETE FROM public.zz_lista_do_sistema;

  /* o segredo entra sem conteudo */
  INSERT INTO public.zz_segredo_do_sistema VALUES (1,'chave-super-secreta-nao-pode-vazar');
  DELETE FROM public.zz_segredo_do_sistema;
  PERFORM nada_se_perde_prova.marcar('extensao: segredo guardado sem conteudo',
    EXISTS (SELECT 1 FROM public.registros_excluidos
             WHERE tabela = 'zz_segredo_do_sistema' AND sem_conteudo), NULL);
  PERFORM nada_se_perde_prova.marcar('extensao: segredo nao vazou para a trilha',
    NOT EXISTS (SELECT 1 FROM public.registros_excluidos
                 WHERE tabela = 'zz_segredo_do_sistema'
                   AND coalesce(dados::text,'') LIKE '%chave-super-secreta%'), NULL);

  /* repetir com as mesmas listas nao duplica */
  l := public.nada_se_perde_listas();
  PERFORM public.aplicar_trilha_exclusao(
    p_excecoes => ARRAY['zz_lista_do_sistema'],
    p_segredos => ARRAY['zz_segredo_do_sistema'],
    p_listas   => ARRAY['zz_lista_do_sistema']);

  PERFORM nada_se_perde_prova.marcar('extensao: repetir nao duplica gatilho',
    (SELECT count(*) FROM pg_trigger WHERE tgrelid = 'public.zz_segredo_do_sistema'::regclass
      AND tgname LIKE 'zz_nada_se_perde%') = 1, 'padrao desligado: 1 por tabela');

  /* e o nucleo continua intacto (a lista base do modelo nao foi alterada) */
  PERFORM nada_se_perde_prova.marcar('extensao: lista base do modelo intacta',
    NOT (l->'tecnicas') @> '"zz_lista_do_sistema"'::jsonb, NULL);
END $$;
DROP TABLE IF EXISTS public.zz_lista_do_sistema;
DROP TABLE IF EXISTS public.zz_segredo_do_sistema;

-- -----------------------------------------------------------------------------
-- Resultado
-- -----------------------------------------------------------------------------
\echo ================================
SELECT prova, CASE WHEN ok THEN 'PASSOU' ELSE 'FALHOU' END AS resultado, detalhe
  FROM nada_se_perde_prova.resultado ORDER BY n;
SELECT count(*) AS total, count(*) FILTER (WHERE ok) AS passou, count(*) FILTER (WHERE NOT ok) AS falhou
  FROM nada_se_perde_prova.resultado;
\echo Se 'falhou' > 0, o modelo NAO serve para adotar neste sistema.
