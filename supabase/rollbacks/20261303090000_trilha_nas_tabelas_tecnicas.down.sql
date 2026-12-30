-- Volta: as duas tabelas tecnicas saem da trilha e a funcao de descarte some.
-- (a trilha ja gravada em registros_excluidos fica: ela nunca se apaga)
DROP FUNCTION IF EXISTS public.descartar_registro_tecnico(text, interval, integer);
DROP TRIGGER IF EXISTS zz_exclusao_logica ON public.query_telemetry;
DROP TRIGGER IF EXISTS zz_exclusao_logica_inicio ON public.query_telemetry;
DROP TRIGGER IF EXISTS zz_exclusao_logica_uma_por_vez ON public.query_telemetry;
DROP TRIGGER IF EXISTS zz_exclusao_logica ON public.webauthn_challenges;
DROP TRIGGER IF EXISTS zz_exclusao_logica_inicio ON public.webauthn_challenges;
DROP TRIGGER IF EXISTS zz_exclusao_logica_uma_por_vez ON public.webauthn_challenges;
-- Devolve a funcao como estava antes desta migration: as duas tabelas de volta
-- na lista de excecao e sem os gatilhos.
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
