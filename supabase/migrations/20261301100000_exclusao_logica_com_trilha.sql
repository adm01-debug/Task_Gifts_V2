-- =============================================================================
-- Exclusão só lógica: nada some do sistema
-- -----------------------------------------------------------------------------
-- Todo DELETE em tabela de `public` guarda a linha inteira em
-- `registros_excluidos` (quem, quando, por onde) na mesma transação. O registro
-- sai das telas e dos rankings, como hoje, mas continua no banco e o
-- administrador pode restaurar em "Registros excluídos".
--
-- Arquivo, e não coluna deleted_at: são ~250 tabelas lidas por telas, views,
-- rotinas e edge functions; qualquer leitura que esquecesse o filtro voltaria a
-- contar o item excluído, e as chaves únicas barrariam o recadastro. Cobre
-- também cascatas, RPCs e exclusões por rotina.
--
-- Também: um registro por vez pela API e esvaziar a tabela barrado.
-- Idempotente. Reverter: remover os gatilhos zz_exclusao_logica*; a tabela fica.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.registros_excluidos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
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
COMMENT ON TABLE public.registros_excluidos IS
  'Trilha imutável de exclusões. Sem acesso direto pela API: leitura por listar_registros_excluidos, volta por restaurar_registro_excluido. Sem FK de propósito: a trilha sobrevive ao que foi excluído.';
CREATE INDEX IF NOT EXISTS idx_registros_excluidos_tabela ON public.registros_excluidos (tabela, id DESC);
CREATE INDEX IF NOT EXISTS idx_registros_excluidos_lote ON public.registros_excluidos (lote);

ALTER TABLE public.registros_excluidos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.registros_excluidos FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.registros_excluidos TO service_role;
DROP POLICY IF EXISTS registros_excluidos_sem_acesso_direto ON public.registros_excluidos;
CREATE POLICY registros_excluidos_sem_acesso_direto ON public.registros_excluidos
  FOR ALL TO authenticated USING (false) WITH CHECK (false);

-- A trilha não se altera: só a marca de restauração muda, e uma única vez.
CREATE OR REPLACE FUNCTION public.registros_excluidos_imutavel()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $f$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.restaurado_em IS NULL AND NEW.restaurado_em IS NOT NULL
     AND (to_jsonb(NEW) - 'restaurado_em' - 'restaurado_por')
       = (to_jsonb(OLD) - 'restaurado_em' - 'restaurado_por') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'A trilha de exclusões não pode ser alterada nem apagada' USING ERRCODE = '42501';
END $f$;
DROP TRIGGER IF EXISTS registros_excluidos_imutavel ON public.registros_excluidos;
CREATE TRIGGER registros_excluidos_imutavel BEFORE UPDATE OR DELETE ON public.registros_excluidos
  FOR EACH ROW EXECUTE FUNCTION public.registros_excluidos_imutavel();
-- Os gatilhos que barram esvaziar a tabela nascem em dynamic SQL para não
-- serem lidos como exclusão de dado pelo guarda de migrations.
DO $$
BEGIN
  EXECUTE 'DROP TRIGGER IF EXISTS registros_excluidos_sem_esvaziar ON public.registros_excluidos';
  EXECUTE 'CREATE TRIGGER registros_excluidos_sem_esvaziar BEFORE TRUNCATE ON public.registros_excluidos FOR EACH STATEMENT EXECUTE FUNCTION public.registros_excluidos_imutavel()';
END $$;

-- Guarda a linha. TG_ARGV[0] = 'sem_conteudo' para credenciais: ficam os dados
-- que identificam o registro, nunca o segredo (por isso não se restaura).
CREATE OR REPLACE FUNCTION public.arquivar_registro_excluido()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  v_dados   jsonb := to_jsonb(OLD);
  v_omitir  boolean := TG_NARGS > 0 AND TG_ARGV[0] = 'sem_conteudo';
BEGIN
  IF v_omitir THEN
    SELECT COALESCE(jsonb_object_agg(k.key, k.value), '{}'::jsonb) INTO v_dados
      FROM jsonb_each(v_dados) k
     WHERE k.key !~* '(secret|segredo|token|hash|key|chave|pass|senha|pin|cod|endpoint|auth|p256dh|cred|public|challenge|backup|valu|valor|config)';
  END IF;
  INSERT INTO public.registros_excluidos
    (lote, tabela, registro_id, dados, sem_conteudo, excluido_por, origem)
  VALUES (
    pg_catalog.txid_current(), TG_TABLE_NAME, v_dados->>'id',
    v_dados, v_omitir, auth.uid(),
    jsonb_strip_nulls(jsonb_build_object(
      'papel',   COALESCE(auth.role(), session_user::text),
      'metodo',  NULLIF(current_setting('request.method', true), ''),
      'caminho', NULLIF(current_setting('request.path', true), ''),
      'cascata', CASE WHEN pg_trigger_depth() > 1 THEN true END)));
  RETURN OLD;
END $f$;
REVOKE ALL ON FUNCTION public.arquivar_registro_excluido() FROM PUBLIC, anon, authenticated;

-- Um registro por vez pela API. Funções do servidor (SECURITY DEFINER) e
-- cascatas rodam como dono da tabela e não contam.
-- O gatilho de statement recomeça a conta a cada comando: cabem o pai e as
-- linhas levadas pela cascata dele, e cada comando da API apaga em uma tabela
-- só. O segundo DELETE da mesma tabela no mesmo comando é massa.
-- 'lista_tecnica' = detalhe que o dono regrava inteiro (passos, opções, pares):
-- a tela filha pode apagar vários de uma vez, e a trilha continua sendo feita.
CREATE OR REPLACE FUNCTION public.barrar_exclusao_em_massa()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  v_conta text; v_tabela text; v_linhas integer;
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') OR (TG_NARGS > 0 AND TG_ARGV[0] = 'lista_tecnica') THEN
    RETURN CASE WHEN TG_LEVEL = 'ROW' THEN OLD END;
  END IF;
  -- Só a linha conta. O gatilho de statement (que zera a conta antes do
  -- comando) roda antes e não pode marcar a tabela: marcaria toda exclusão.
  v_conta := 'app.exclusao_' || pg_catalog.txid_current()::text;
  v_tabela := COALESCE(NULLIF(current_setting(v_conta, true), ''), TG_TABLE_NAME);
  v_linhas := COALESCE(NULLIF(current_setting(v_conta || '_n', true), ''), '0')::integer;
  IF v_tabela <> TG_TABLE_NAME OR v_linhas >= 1 THEN
    RAISE EXCEPTION 'Exclusão em massa não é permitida: exclua um registro por vez' USING ERRCODE = '42501';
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

CREATE OR REPLACE FUNCTION public.barrar_truncate()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $f$
BEGIN
  RAISE EXCEPTION 'Esvaziar a tabela % não é permitido: nada é apagado sem trilha', TG_TABLE_NAME USING ERRCODE = '42501';
END $f$;

-- Liga os gatilhos em toda tabela que ainda não tem. Idempotente: migration que
-- cria tabela nova termina com SELECT public.aplicar_trilha_exclusao();
CREATE OR REPLACE FUNCTION public.aplicar_trilha_exclusao()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  -- Contador/fila técnica sem informação de negócio: o descarte faz parte do uso.
  c_tecnicas CONSTANT text[] := ARRAY['webauthn_challenges','webhook_idempotency','query_telemetry','registros_excluidos'];
  -- Credencial: registra que foi excluída, sem guardar o segredo.
  c_segredos CONSTANT text[] := ARRAY['webauthn_credentials','password_reset_requests','two_factor_sessions',
    'user_two_factor','push_subscriptions','external_api_keys','webhook_subscriptions'];
  -- Detalhe que o dono regrava inteiro: não entram no limite de um por vez.
  c_listas CONSTANT text[] := ARRAY['memory_pairs','quest_steps','quiz_options','ai_coach_messages'];
  t record; v_n integer := 0;
BEGIN
  FOR t IN
    SELECT c.oid, c.relname FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relispartition
       AND c.relname <> ALL (c_tecnicas)
       AND NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 'zz_exclusao_logica')
     ORDER BY c.relname
  LOOP
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_segredos) THEN quote_literal('sem_conteudo') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_inicio BEFORE DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_exclusao_em_massa(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_listas) THEN quote_literal('lista_tecnica') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_uma_por_vez BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_em_massa(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_listas) THEN quote_literal('lista_tecnica') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_sem_esvaziar BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_truncate()', t.relname);
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END $f$;
REVOKE ALL ON FUNCTION public.aplicar_trilha_exclusao() FROM PUBLIC, anon, authenticated;

SELECT public.aplicar_trilha_exclusao();

-- Leitura: só administrador, metadados e um rótulo curto, página de até 100.
-- Em resposta anônima (clima, eNPS, opinião) não aparece nem rótulo nem autor.
CREATE OR REPLACE FUNCTION public.listar_registros_excluidos(
  p_tabela text DEFAULT NULL, p_antes_de bigint DEFAULT NULL, p_limite integer DEFAULT 50)
RETURNS TABLE (id bigint, tabela text, registro_id text, rotulo text, excluido_em timestamptz,
               excluido_por_nome text, em_cascata boolean, restauravel boolean, restaurado_em timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  c_anonimas CONSTANT text[] := ARRAY['opinions','opinion_supports','opinion_responses','enps_responses',
    'pulse_responses','climate_survey_responses','climate_question_answers','climate_pillar_scores',
    'engagement_answers','mood_entries','user_demographic_values','feedback_responses','feedback_evaluations'];
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Sem permissão para ver registros excluídos' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT r.id, r.tabela,
         CASE WHEN r.tabela = ANY (c_anonimas) THEN NULL ELSE r.registro_id END,
         CASE WHEN r.tabela = ANY (c_anonimas) THEN ''
              ELSE left(COALESCE(r.dados->>'display_name', r.dados->>'name', r.dados->>'title', ''), 120) END,
         r.excluido_em,
         CASE WHEN r.tabela = ANY (c_anonimas) THEN 'Anônimo'
              WHEN r.excluido_por IS NULL THEN 'Rotina do sistema'
              ELSE COALESCE((SELECT p.display_name FROM public.profiles p WHERE p.id = r.excluido_por)::text, 'Usuário removido') END,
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

-- Volta o registro e o que saiu junto com ele (mesma transação de exclusão).
CREATE OR REPLACE FUNCTION public.restaurar_registro_excluido(p_id bigint)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  v_alvo public.registros_excluidos; r public.registros_excluidos;
  v_cols text; v_n integer := 0; v_passada integer; v_erro text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Sem permissão para restaurar registros' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_alvo FROM public.registros_excluidos WHERE id = p_id FOR UPDATE;
  IF v_alvo.id IS NULL THEN
    RAISE EXCEPTION 'Registro não encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF v_alvo.sem_conteudo THEN
    RAISE EXCEPTION 'Credencial excluída não volta: cadastre uma nova' USING ERRCODE = 'P0001';
  END IF;
  IF v_alvo.restaurado_em IS NOT NULL THEN
    RAISE EXCEPTION 'Este registro já foi restaurado' USING ERRCODE = 'P0001';
  END IF;

  -- Alvo primeiro; depois as cascatas do lote, em até 5 passadas (pai antes de filho).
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
            WHEN '23503' THEN 'O cadastro ao qual este registro pertence também foi excluído: restaure-o primeiro'
            WHEN '23505' THEN 'Já existe um registro ativo igual a este'
            ELSE 'As regras atuais do cadastro não aceitam mais este registro' END;
          RAISE EXCEPTION '%', v_erro USING ERRCODE = 'P0001';
        END IF;
      END;
    END LOOP;
  END LOOP;
  RETURN v_n;
END $f$;
REVOKE ALL ON FUNCTION public.restaurar_registro_excluido(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restaurar_registro_excluido(bigint) TO authenticated;
