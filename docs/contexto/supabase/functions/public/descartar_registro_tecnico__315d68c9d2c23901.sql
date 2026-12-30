CREATE OR REPLACE FUNCTION public.descartar_registro_tecnico(p_tabela text, p_antes_de interval DEFAULT '7 days'::interval, p_limite integer DEFAULT 5000)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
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
END $function$
