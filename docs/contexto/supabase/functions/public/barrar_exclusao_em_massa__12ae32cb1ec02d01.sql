CREATE OR REPLACE FUNCTION public.barrar_exclusao_em_massa()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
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
END $function$
