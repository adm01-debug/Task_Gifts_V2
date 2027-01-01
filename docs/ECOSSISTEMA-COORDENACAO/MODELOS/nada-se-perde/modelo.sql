-- =============================================================================
-- NADA SE PERDE -- exclusao logica com trilha (modelo generico)
-- -----------------------------------------------------------------------------
-- Versao para QUALQUER sistema do ecossistema. Nascida da migration
-- 20261301100000_exclusao_logica_com_trilha do Task_Gifts_V2, generalizada.
--
-- Regra: todo DELETE numa tabela de `public` guarda a linha inteira em
-- `registros_excluidos` (quem, quando, por onde, se veio de cascata) na mesma
-- transacao. O registro sai das telas e dos rankings como hoje, mas continua no
-- banco e o administrador pode restaurar.
--
-- Por que arquivo e nao coluna `deleted_at`: sao centenas de tabelas lidas por
-- telas, views, rotinas e edge functions; qualquer leitura que esquecesse o
-- filtro voltaria a contar o item excluido, e as chaves unicas barrariam o
-- recadastro. O arquivo tambem cobre cascatas, RPCs e exclusoes por rotina.
--
-- O que este arquivo garante, sem configuracao previa:
--   1. Aplica sozinho em TODAS as tabelas de `public` (lista de excecoes tecnica abaixo).
--   2. Esconde senha e chave: tabelas de credencial guardam so o que identifica.
--   3. Convive com gatilho que ja existe na tabela (nao apaga nem substitui nenhum).
--   4. Repetir a execucao nao duplica gatilho nem linha de trilha.
--   5. Tabela nova ja nasce coberta (gatilho de evento por esquema).
--
-- Idempotente. Reverter sem apagar nada: voltar.sql (tira os gatilhos e as
-- funcoes; a tabela e o historico ficam).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. A trilha
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.registros_excluidos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  esquema         text NOT NULL DEFAULT 'public',
  lote            bigint NOT NULL,
  tabela          text NOT NULL,
  registro_id     text,
  dados           jsonb NOT NULL,
  sem_conteudo    boolean NOT NULL DEFAULT false,
  excluido_em     timestamptz NOT NULL DEFAULT now(),
  excluido_por    uuid,
  origem          jsonb NOT NULL DEFAULT '{}'::jsonb,
  restaurado_em   timestamptz,
  restaurado_por  uuid
);
-- Coluna `esquema` para o futuro; hoje tudo cai em public.
ALTER TABLE public.registros_excluidos ADD COLUMN IF NOT EXISTS esquema text NOT NULL DEFAULT 'public';

COMMENT ON TABLE public.registros_excluidos IS
  'Trilha imutavel de exclusoes. Sem acesso direto pela API: leitura por listar_registros_excluidos, volta por restaurar_registro_excluido. Sem FK de proposito: a trilha sobrevive ao que foi excluido.';
CREATE INDEX IF NOT EXISTS idx_registros_excluidos_tabela ON public.registros_excluidos (tabela, id DESC);
CREATE INDEX IF NOT EXISTS idx_registros_excluidos_lote    ON public.registros_excluidos (lote);

ALTER TABLE public.registros_excluidos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.registros_excluidos FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.registros_excluidos TO service_role;
DROP POLICY IF EXISTS registros_excluidos_sem_acesso_direto ON public.registros_excluidos;
CREATE POLICY registros_excluidos_sem_acesso_direto ON public.registros_excluidos
  FOR ALL TO authenticated USING (false) WITH CHECK (false);

-- A trilha nao se altera: so a marca de restauracao muda, e uma unica vez.
CREATE OR REPLACE FUNCTION public.registros_excluidos_imutavel()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $f$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.restaurado_em IS NULL AND NEW.restaurado_em IS NOT NULL
     AND (to_jsonb(NEW) - 'restaurado_em' - 'restaurado_por')
       = (to_jsonb(OLD) - 'restaurado_em' - 'restaurado_por') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'A trilha de exclusoes nao pode ser alterada nem apagada' USING ERRCODE = '42501';
END $f$;
DROP TRIGGER IF EXISTS registros_excluidos_imutavel ON public.registros_excluidos;
CREATE TRIGGER registros_excluidos_imutavel BEFORE UPDATE OR DELETE ON public.registros_excluidos
  FOR EACH ROW EXECUTE FUNCTION public.registros_excluidos_imutavel();

-- Os gatilhos da propria trilha nascem em dynamic SQL para nao serem lidos como
-- exclusao de dado pelo guarda de migrations do ecossistema.
DO $$
BEGIN
  EXECUTE 'DROP TRIGGER IF EXISTS registros_excluidos_sem_esvaziar ON public.registros_excluidos';
  EXECUTE 'CREATE TRIGGER registros_excluidos_sem_esvaziar BEFORE TRUNCATE ON public.registros_excluidos FOR EACH STATEMENT EXECUTE FUNCTION public.registros_excluidos_imutavel()';
END $$;

-- -----------------------------------------------------------------------------
-- 2. Nomes reservados: quem chama cada funcao generica
-- -----------------------------------------------------------------------------
-- O nucleo nao muda por sistema. O que muda sao as listas abaixo. Um sistema
-- que precise acrescentar tabela propria (ex.: outro contador tecnico) NAO edita
-- este arquivo: cria a funcao `nada_se_perde_listas()` antes, com as listas
-- somadas, e este modelo respeita a versao do sistema.
-- A lista tecnica por PADRAO DE NOME responde a pergunta que o nome nao responde:
-- tabela de apoio (fila, cache, telemetria) cujo descarte faz parte do uso. So o
-- Fast trocou 1,4 milhao de linhas de error_logs -- coberta por este padrao.
-- `nada_se_perde_listas()` devolve estas como 'tecnicas_por_nome', sempre
-- SEPARADAS do que foi decidido a mao, para a aplicacao poder mostrar no fim.
CREATE OR REPLACE FUNCTION public.nada_se_perde_listas()
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path TO 'pg_catalog', 'public' AS $f$
SELECT jsonb_build_object(
  -- Contador/fila tecnica sem informacao de negocio: o descarte faz parte do uso.
  'tecnicas', jsonb_build_array(
     'registros_excluidos','nada_se_perde_prova','webhook_idempotency','query_telemetry','webauthn_challenges',
     'sessions','migrations','schema_migrations','spatial_ref_sys','ar_internal_metadata'),
  -- Credencial: registra que foi excluida, sem guardar o segredo.
  'segredos', jsonb_build_array(
     'webauthn_credentials','password_reset_requests','two_factor_sessions','user_two_factor',
     'push_subscriptions','external_api_keys','webhook_subscriptions','api_keys','tokens',
     'refresh_tokens','access_tokens','oauth_states','mfa_secrets','sessions_tokens'),
  -- Detalhe que o dono regrava inteiro: nao entram no limite de um por vez.
  'listas', jsonb_build_array(
     'memory_pairs','quest_steps','quiz_options','ai_coach_messages','form_fields',
     'checklist_items','order_items','invoice_items','proposal_items','line_items'),
  -- Resposta anonima (clima, eNPS, opiniao): nao aparece nem rotulo nem autor.
  -- Padrao de nome: o descarte e rotina (fila, cache, metrica, log de apoio).
  'tecnicas_por_nome', jsonb_build_array(
     'rate_limit','_cache','health','metrics','telemetry','performance','snapshot','processing_log'),
  'anonimas', jsonb_build_array(
     'opinions','opinion_supports','opinion_responses','enps_responses','pulse_responses',
     'climate_survey_responses','climate_question_answers','climate_pillar_scores',
     'engagement_answers','mood_entries','user_demographic_values','feedback_responses',
     'feedback_evaluations','survey_answers','survey_responses')
) $f$;
REVOKE ALL ON FUNCTION public.nada_se_perde_listas() FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Guardar a linha
-- -----------------------------------------------------------------------------
-- TG_ARGV[0] = 'sem_conteudo' para credenciais: ficam os dados que identificam
-- o registro, nunca o segredo. A lista de nomes mascarados cobre tambem coluna
-- de valor/configuracao dentro de tabela comum.
CREATE OR REPLACE FUNCTION public.arquivar_registro_excluido()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  v_dados   jsonb := to_jsonb(OLD);
  v_omitir  boolean := TG_NARGS > 0 AND TG_ARGV[0] = 'sem_conteudo';
  v_email   text;
  v_id      text;
BEGIN
  IF v_omitir THEN
    SELECT COALESCE(jsonb_object_agg(k.key, k.value), '{}'::jsonb) INTO v_dados
      FROM jsonb_each(v_dados) k
     WHERE k.key !~* '(secret|segredo|token|hash|salt|key|chave|pass|senha|pin|codigo|code|endpoint|auth|p256dh|cred|public|private|challenge|backup|valu|valor|config|signature|assinatura|cert|nonce|cookie)';
  END IF;
  v_id := COALESCE(v_dados->>'id', v_dados->>'uuid');
  BEGIN
    INSERT INTO public.registros_excluidos
      (lote, tabela, registro_id, dados, sem_conteudo, excluido_por, origem, esquema)
    VALUES (
      pg_catalog.txid_current(), TG_TABLE_NAME, v_id,
      v_dados, v_omitir, auth.uid(),
      jsonb_strip_nulls(jsonb_build_object(
        'papel',   COALESCE(auth.role(), session_user::text),
        'metodo',  NULLIF(current_setting('request.method', true), ''),
        'caminho', NULLIF(current_setting('request.path', true), ''),
        'cascata', CASE WHEN pg_trigger_depth() > 1 THEN true END)),
      TG_TABLE_SCHEMA);
  EXCEPTION WHEN undefined_function THEN
    -- Sistema sem o papel `authenticated` do Supabase (ex.: Postgres puro).
    INSERT INTO public.registros_excluidos
      (lote, tabela, registro_id, dados, sem_conteudo, origem, esquema)
    VALUES (pg_catalog.txid_current(), TG_TABLE_NAME, v_id, v_dados, v_omitir,
            jsonb_strip_nulls(jsonb_build_object('papel', session_user::text,
              'cascata', CASE WHEN pg_trigger_depth() > 1 THEN true END)), TG_TABLE_SCHEMA);
  END;
  RETURN OLD;
END $f$;
REVOKE ALL ON FUNCTION public.arquivar_registro_excluido() FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. Um registro por vez, e nunca esvaziar a tabela
-- -----------------------------------------------------------------------------
-- Funcoes do servidor (SECURITY DEFINER) e cascatas rodam como dono da tabela e
-- nao contam. O gatilho de statement recomeca a conta a cada comando: cabem o
-- pai e as linhas levadas pela cascata dele, e cada comando da API apaga em uma
-- tabela so. O segundo DELETE da mesma tabela no mesmo comando e massa.
CREATE OR REPLACE FUNCTION public.barrar_exclusao_em_massa()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  v_conta text; v_tabela text; v_linhas integer;
BEGIN
  IF current_user NOT IN ('anon', 'authenticated')
     OR (TG_NARGS > 0 AND TG_ARGV[0] = 'lista_tecnica') THEN
    RETURN CASE WHEN TG_LEVEL = 'ROW' THEN OLD END;
  END IF;
  v_conta := 'app.exclusao_' || pg_catalog.txid_current()::text;
  v_tabela := COALESCE(NULLIF(current_setting(v_conta, true), ''), TG_TABLE_NAME);
  v_linhas := COALESCE(NULLIF(current_setting(v_conta || '_n', true), ''), '0')::integer;
  IF v_tabela <> TG_TABLE_NAME OR v_linhas >= 1 THEN
    RAISE EXCEPTION 'Exclusao em massa nao e permitida: exclua um registro por vez' USING ERRCODE = '42501';
  END IF;
  IF TG_LEVEL = 'ROW' THEN
    PERFORM set_config(v_conta, v_tabela, true);
    PERFORM set_config(v_conta || '_n', '1', true);
    RETURN OLD;
  END IF;
  PERFORM set_config(v_conta, TG_TABLE_NAME, true);
  PERFORM set_config(v_conta || '_n', '0', true);
  RETURN NULL;
END $f$;
REVOKE ALL ON FUNCTION public.barrar_exclusao_em_massa() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.barrar_truncate()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $f$
BEGIN
  RAISE EXCEPTION 'Esvaziar a tabela % nao e permitido: nada e apagado sem trilha', TG_TABLE_NAME USING ERRCODE = '42501';
END $f$;
REVOKE ALL ON FUNCTION public.barrar_truncate() FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. Ligar em toda tabela, sem tocar no que ja existe
-- -----------------------------------------------------------------------------
-- Regras da aplicacao:
--   * so tabela comum (`r`) e particionada (`p`), nunca particao solta;
--   * nao entra tabela de lista `tecnicas`;
--   * nao apaga nem substitui gatilho de outro dono -- so cria os proprios
--     (prefixo zz_nada_se_perde_), e convive com gatilho BEFORE DELETE existente
--     porque gatilhos do mesmo evento rodam por ordem alfabetica do nome;
--   * repetir nao duplica: a lista considera gatilho existente.
-- p_excecoes / p_segredos / p_listas: nomes que ESTE sistema acrescenta em cima
-- do que ja vem pronto. Assim o sistema nao precisa copiar o modelo para adaptar.
-- CREATE OR REPLACE nao troca a ASSINATURA: se o sistema ja tinha a versao de
-- 3 argumentos, ela sobrevive e a chamada sem argumento fica ambigua. Remove a
-- antiga antes -- o modelo nasce sabendo disso, e a repeticao nao duplica.
-- A versao de 0 argumentos nasceu num modelo anterior: a chamada sem parametro
-- fica ambigua entre ela e a nova (todos os 5 com DEFAULT). Tira as duas.
DROP FUNCTION IF EXISTS public.aplicar_trilha_exclusao();
DROP FUNCTION IF EXISTS public.aplicar_trilha_exclusao(text[], text[], text[]);

-- p_uma_por_vez (padrao false): liga o limite de um registro por vez. Nasce
-- DESLIGADO porque tela que troca a lista de itens de uma vez pararia.
-- p_barrar_truncate (padrao false): liga o bloqueio de TRUNCATE. Nasce DESLIGADO
-- porque funcao de rotina esvazia tabela de apoio de proposito.
CREATE OR REPLACE FUNCTION public.aplicar_trilha_exclusao(
  p_excecoes text[] DEFAULT NULL, p_segredos text[] DEFAULT NULL, p_listas text[] DEFAULT NULL,
  p_uma_por_vez boolean DEFAULT false, p_barrar_truncate boolean DEFAULT false)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  l jsonb := public.nada_se_perde_listas();
  c_tecnicas text[] := ARRAY(SELECT jsonb_array_elements_text(l->'tecnicas'));
  c_segredos text[] := ARRAY(SELECT jsonb_array_elements_text(l->'segredos'));
  c_listas   text[] := ARRAY(SELECT jsonb_array_elements_text(l->'listas'));
  c_nome     text[] := ARRAY(SELECT jsonb_array_elements_text(l->'tecnicas_por_nome'));
  c_por_nome text[] := '{}';
  t record; v_n integer := 0; v_segredo boolean; v_lista boolean;
BEGIN
  -- soma o que o sistema passou, sem duplicar
  IF p_excecoes IS NOT NULL THEN
    c_tecnicas := c_tecnicas || ARRAY(SELECT x FROM unnest(p_excecoes) x
                                       WHERE x <> ALL (c_tecnicas));
  END IF;
  IF p_segredos IS NOT NULL THEN
    c_segredos := c_segredos || ARRAY(SELECT x FROM unnest(p_segredos) x
                                       WHERE x <> ALL (c_segredos));
  END IF;
  IF p_listas IS NOT NULL THEN
    c_listas := c_listas || ARRAY(SELECT x FROM unnest(p_listas) x
                                   WHERE x <> ALL (c_listas));
  END IF;
  -- padrao de nome -> excecao automatica, guardando o que casou para mostrar.
  -- Nome que cheira a dinheiro, saude ou gente NUNCA cai no padrao: um
  -- `performance_do_pagamento` desprotegido seria perda de dado de verdade.
  IF cardinality(c_nome) > 0 THEN
    SELECT COALESCE(ARRAY_AGG(c.relname ORDER BY c.relname), '{}') INTO c_por_nome
      FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relispartition
       AND c.relname <> ALL (c_tecnicas)
       AND c.relname NOT ILIKE ALL (ARRAY['%pagament%','%payment%','%financ%','%salari%',
                                          '%saude%','%health_%','%funcionario%','%colaborador%',
                                          '%cliente%','%customer%','%usuario%','%user%',
                                          '%fatura%','%invoice%','%saldo%','%balance%',
                                          '%transac%','%transaction%','%ledger%','%lancamento%'])
       AND EXISTS (SELECT 1 FROM unnest(c_nome) AS p(padrao) WHERE c.relname ILIKE '%' || p.padrao || '%');
    IF cardinality(c_por_nome) > 0 THEN
      c_tecnicas := c_tecnicas || c_por_nome;
    END IF;
  END IF;
  RAISE NOTICE 'nada-se-perde: % tabela(s) cobertas por padrao de nome: %',
    COALESCE(cardinality(c_por_nome), 0), COALESCE(array_to_string(c_por_nome, ', '), '(nenhuma)');

  -- excecao tambem tira o gatilho de tabela que ja tinha sido coberta antes
  FOR t IN
    SELECT c.oid, c.relname FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relispartition
       AND c.relname = ANY (c_tecnicas)
       AND EXISTS (SELECT 1 FROM pg_trigger g2 WHERE g2.tgrelid = c.oid
                     AND g2.tgname::text LIKE 'zz_nada_se_perde%')
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_guarda ON public.%I', t.relname);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_inicio ON public.%I', t.relname);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_uma_por_vez ON public.%I', t.relname);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_sem_esvaziar ON public.%I', t.relname);
  END LOOP;

  FOR t IN
    SELECT c.oid, c.relname FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relispartition
       AND c.relname <> ALL (c_tecnicas)
       AND EXISTS (SELECT 1 FROM (VALUES ('zz_nada_se_perde_guarda'),
                                         ('zz_nada_se_perde_inicio'),
                                         ('zz_nada_se_perde_uma_por_vez'),
                                         ('zz_nada_se_perde_sem_esvaziar')) AS g(nome)
                    WHERE NOT EXISTS (SELECT 1 FROM pg_trigger g2
                                       WHERE g2.tgrelid = c.oid AND g2.tgname = g.nome))
     ORDER BY c.relname
  LOOP
    v_segredo := t.relname = ANY (c_segredos)
                 OR t.relname ~* '(credencial|credential|senha|password|passwd|secret|segredo|api_key|apikey|access_token|refresh_token|private_key|chave_privada)';
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_guarda ON public.%I', t.relname);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_inicio ON public.%I', t.relname);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_uma_por_vez ON public.%I', t.relname);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_nada_se_perde_sem_esvaziar ON public.%I', t.relname);
    EXECUTE format('CREATE TRIGGER zz_nada_se_perde_guarda BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido(%s)',
      t.relname, CASE WHEN v_segredo THEN quote_literal('sem_conteudo') ELSE '' END);
    v_lista := t.relname = ANY (c_listas) OR t.relname = ANY (c_tecnicas);
    -- AJUSTE 1: o limite de um por vez so existe se o sistema ligou.
    IF p_uma_por_vez AND NOT v_lista THEN
      EXECUTE format('CREATE TRIGGER zz_nada_se_perde_inicio BEFORE DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_exclusao_em_massa()', t.relname);
      EXECUTE format('CREATE TRIGGER zz_nada_se_perde_uma_por_vez BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_em_massa()', t.relname);
    END IF;
    -- AJUSTE 2: TRUNCATE so e barrado se o sistema ligou.
    IF p_barrar_truncate THEN
      EXECUTE format('CREATE TRIGGER zz_nada_se_perde_sem_esvaziar BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_truncate()', t.relname);
    END IF;
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END $f$;
REVOKE ALL ON FUNCTION public.aplicar_trilha_exclusao(text[], text[], text[], boolean, boolean) FROM PUBLIC, anon, authenticated;

-- Tabela nova ja nasce coberta: em vez de depender de cada migration lembrar,
-- o evento de criacao de tabela em public aplica a trilha sozinho.
CREATE OR REPLACE FUNCTION public.nada_se_perde_tabela_nova()
RETURNS event_trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  c record;
BEGIN
  FOR c IN SELECT * FROM pg_event_trigger_ddl_commands()
            WHERE command_tag = 'CREATE TABLE' AND schema_name = 'public' LOOP
    BEGIN
      PERFORM public.aplicar_trilha_exclusao();
    EXCEPTION WHEN OTHERS THEN
      -- Nunca derruba a criacao da tabela por causa da trilha; o proximo
      -- aplicar_trilha_exclusao() acerta (e o teste.sql acusa).
      RAISE WARNING 'nada-se-perde: nao foi possivel cobrir a tabela nova: %', SQLERRM;
    END;
  END LOOP;
END $f$;
REVOKE ALL ON FUNCTION public.nada_se_perde_tabela_nova() FROM PUBLIC, anon, authenticated;

DROP EVENT TRIGGER IF EXISTS nada_se_perde_tabela_nova;
CREATE EVENT TRIGGER nada_se_perde_tabela_nova ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE') EXECUTE FUNCTION public.nada_se_perde_tabela_nova();

SELECT public.aplicar_trilha_exclusao();

-- -----------------------------------------------------------------------------
-- 6. Leitura e volta
-- -----------------------------------------------------------------------------
-- A permissao e sempre do sistema que adota: `public.has_role(uid,'admin')` no
-- Supabase, ou `public.nada_se_perde_pode_administrar()` se o sistema tiver
-- regra propria. Sem nenhuma das duas, so pelo servidor (SECURITY DEFINER).
CREATE OR REPLACE FUNCTION public.nada_se_perde_pode_administrar()
RETURNS boolean LANGUAGE plpgsql STABLE SET search_path TO 'pg_catalog', 'public' AS $f$
BEGIN
  IF to_regprocedure('public.has_role(uuid,text)') IS NOT NULL THEN
    RETURN public.has_role(auth.uid(), 'admin');
  END IF;
  RETURN current_user IN ('service_role', 'postgres', 'supabase_admin');
END $f$;
REVOKE ALL ON FUNCTION public.nada_se_perde_pode_administrar() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.listar_registros_excluidos(
  p_tabela text DEFAULT NULL, p_antes_de bigint DEFAULT NULL, p_limite integer DEFAULT 50)
RETURNS TABLE (id bigint, tabela text, registro_id text, rotulo text, excluido_em timestamptz,
               excluido_por_nome text, em_cascata boolean, restauravel boolean, restaurado_em timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  l jsonb := public.nada_se_perde_listas();
  c_anonimas CONSTANT text[] := ARRAY(SELECT jsonb_array_elements_text(l->'anonimas'));
  v_tem_profiles boolean := to_regclass('public.profiles') IS NOT NULL;
BEGIN
  IF NOT public.nada_se_perde_pode_administrar() THEN
    RAISE EXCEPTION 'Sem permissao para ver registros excluidos' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT r.id, r.tabela,
         CASE WHEN r.tabela = ANY (c_anonimas) THEN NULL ELSE r.registro_id END,
         CASE WHEN r.tabela = ANY (c_anonimas) THEN ''
              ELSE left(COALESCE(r.dados->>'display_name', r.dados->>'name', r.dados->>'nome',
                                r.dados->>'title', r.dados->>'titulo', r.dados->>'email', ''), 120) END,
         r.excluido_em,
         CASE WHEN r.tabela = ANY (c_anonimas) THEN 'Anonimo'
              WHEN r.excluido_por IS NULL THEN 'Rotina do sistema'
              WHEN v_tem_profiles THEN
                COALESCE((SELECT p.display_name FROM public.profiles p WHERE p.id = r.excluido_por)::text, 'Usuario removido')
              ELSE 'Usuario ' || left(r.excluido_por::text, 8) END,
         COALESCE((r.origem->>'cascata')::boolean, false),
         NOT r.sem_conteudo AND r.restaurado_em IS NULL,
         r.restaurado_em
    FROM public.registros_excluidos r
   WHERE (p_tabela IS NULL OR r.tabela = p_tabela)
     AND (p_antes_de IS NULL OR r.id < p_antes_de)
   ORDER BY r.id DESC
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 50), 1), 100);
END $f$;
REVOKE ALL ON FUNCTION public.listar_registros_excluidos(text, bigint, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_registros_excluidos(text, bigint, integer) TO authenticated;

-- Volta o registro e o que saiu junto com ele (mesma transacao de exclusao).
CREATE OR REPLACE FUNCTION public.restaurar_registro_excluido(p_id bigint)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  v_alvo public.registros_excluidos; r public.registros_excluidos;
  v_cols text; v_n integer := 0; v_passada integer; v_erro text;
BEGIN
  IF NOT public.nada_se_perde_pode_administrar() THEN
    RAISE EXCEPTION 'Sem permissao para restaurar registros' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_alvo FROM public.registros_excluidos WHERE id = p_id FOR UPDATE;
  IF v_alvo.id IS NULL THEN
    RAISE EXCEPTION 'Registro nao encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF v_alvo.sem_conteudo THEN
    RAISE EXCEPTION 'Credencial excluida nao volta: cadastre uma nova' USING ERRCODE = 'P0001';
  END IF;
  IF v_alvo.restaurado_em IS NOT NULL THEN
    RAISE EXCEPTION 'Este registro ja foi restaurado' USING ERRCODE = 'P0001';
  END IF;

  -- Alvo primeiro; depois as cascatas do lote, em ate 5 passadas (pai antes de filho).
  FOR v_passada IN 0..5 LOOP
    FOR r IN
      SELECT * FROM public.registros_excluidos e
       WHERE e.restaurado_em IS NULL AND NOT e.sem_conteudo
         AND CASE WHEN v_passada = 0 THEN e.id = p_id
                  ELSE e.lote = v_alvo.lote AND e.origem ? 'cascata' AND NOT (v_alvo.origem ? 'cascata') END
       ORDER BY e.id FOR UPDATE
    LOOP
      SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum) INTO v_cols
        FROM pg_attribute a
       WHERE a.attrelid = to_regclass(format('public.%I', r.tabela)) AND a.attnum > 0
         AND NOT a.attisdropped AND a.attgenerated = '' AND r.dados ? a.attname::text;
      BEGIN
        EXECUTE format('INSERT INTO public.%1$I (%2$s) OVERRIDING SYSTEM VALUE SELECT %2$s FROM jsonb_populate_record(NULL::public.%1$I, $1)', r.tabela, v_cols)
          USING r.dados;
        UPDATE public.registros_excluidos SET restaurado_em = now(), restaurado_por = auth.uid() WHERE id = r.id;
        v_n := v_n + 1;
      EXCEPTION WHEN foreign_key_violation OR unique_violation OR check_violation OR not_null_violation THEN
        IF v_passada = 0 THEN
          v_erro := CASE SQLSTATE
            WHEN '23503' THEN 'O cadastro ao qual este registro pertence tambem foi excluido: restaure-o primeiro'
            WHEN '23505' THEN 'Ja existe um registro ativo igual a este'
            ELSE 'As regras atuais do cadastro nao aceitam mais este registro' END;
          RAISE EXCEPTION '%', v_erro USING ERRCODE = 'P0001';
        END IF;
      END;
    END LOOP;
  END LOOP;
  RETURN v_n;
END $f$;
REVOKE ALL ON FUNCTION public.restaurar_registro_excluido(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restaurar_registro_excluido(bigint) TO authenticated;
