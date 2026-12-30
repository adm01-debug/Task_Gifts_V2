-- =============================================================================
-- Contador e desafio tambem guardam trilha
-- -----------------------------------------------------------------------------
-- `query_telemetry` (medidor de consulta) e `webauthn_challenges` (desafio de
-- login que expira sozinho) ficaram de fora da exclusao logica porque sao
-- tabelas tecnicas: a rotina precisa descartar as antigas. Mas as duas guardam
-- `user_id`: apagar sem rastro viola "nada some do sistema".
--
-- A copia destas duas NAO guarda o conteudo. Em `webauthn_challenges` o conteudo
-- e o desafio do login (quem tivesse a copia poderia reaproveitar a prova) e em
-- `query_telemetry` e so medicao. As duas entram em `c_segredos`, e a copia
-- registra apenas que a linha existiu (modo 'sem_conteudo').
--
-- Aqui elas entram na trilha como as demais e ganham a saida legitima: a funcao
-- `descartar_registro_tecnico` apaga o registro ANTIGO (com prazo) guardando a
-- linha em `registros_excluidos` - inteira nas demais tabelas, e so a prova de
-- que existiu (sem o desafio) nestas duas. Excluir pela API segue barrado.
-- Idempotente.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.descartar_registro_tecnico(
  p_tabela text, p_antes_de interval DEFAULT '7 days', p_limite integer DEFAULT 5000)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  c_tecnicas CONSTANT text[] := ARRAY['query_telemetry','webauthn_challenges'];
  v_n integer;
BEGIN
  IF p_tabela IS NULL OR NOT (p_tabela = ANY (c_tecnicas)) THEN
    RAISE EXCEPTION 'Tabela % nao e descarte tecnico', p_tabela USING ERRCODE = '22023';
  END IF;
  IF p_antes_de IS NULL OR p_antes_de < interval '1 day' THEN
    RAISE EXCEPTION 'Prazo minimo de 1 dia: descarte so o que ja perdeu a validade' USING ERRCODE = '22023';
  END IF;
  EXECUTE format(
    'WITH alvo AS (SELECT ctid FROM public.%1$I WHERE created_at < now() - $1 ORDER BY created_at LIMIT $2)
     DELETE FROM public.%1$I t USING alvo a WHERE t.ctid = a.ctid', p_tabela)
    USING p_antes_de, LEAST(GREATEST(COALESCE(p_limite, 5000), 1), 50000);
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END $f$;
REVOKE ALL ON FUNCTION public.descartar_registro_tecnico(text, interval, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.descartar_registro_tecnico(text, interval, integer) TO service_role;

-- Entra na trilha. O mesmo laco de `aplicar_trilha_exclusao`, sem as listas
-- tecnicas: aqui as duas tabelas recebem os gatilhos de verdade. A de desafio
-- guarda segredo e vai na lista de baixo, para a copia sair sem o valor.
DO $d$
DECLARE
  t record;
  c_segredos CONSTANT text[] := ARRAY['webauthn_challenges'];
BEGIN
  FOR t IN
    SELECT c.relname FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND NOT c.relispartition
       AND c.relname IN ('query_telemetry','webauthn_challenges')
       AND NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 'zz_exclusao_logica')
  LOOP
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_segredos) THEN quote_literal('sem_conteudo') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_inicio BEFORE DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_exclusao_em_massa()', t.relname);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_uma_por_vez BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_em_massa(%s)', t.relname, quote_literal('lista_tecnica'));
-- A saida: apaga o antigo, guardando a linha inteira. Vai por gatilho de
-- sentenca porque a rotina pode descartar em lote; o limite de um por vez nao
-- vale aqui (a linha vai para a trilha do mesmo jeito).
  END LOOP;
END $d$;

-- E sai da lista de excecoes para as tabelas que nascerem ou forem tocadas depois.
CREATE OR REPLACE FUNCTION public.aplicar_trilha_exclusao()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  c_tecnicas CONSTANT text[] := ARRAY['webhook_idempotency','registros_excluidos'];
  c_segredos CONSTANT text[] := ARRAY['webauthn_challenges','webauthn_credentials','password_reset_requests','two_factor_sessions',
    'user_two_factor','push_subscriptions','external_api_keys','webhook_subscriptions'];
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