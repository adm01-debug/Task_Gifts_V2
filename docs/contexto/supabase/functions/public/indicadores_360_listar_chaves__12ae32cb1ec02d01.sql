CREATE OR REPLACE FUNCTION public.indicadores_360_listar_chaves()
 RETURNS TABLE(id uuid, nome text, empresa_id text, ativo boolean, expira_em timestamp with time zone, criado_em timestamp with time zone, ultimo_acesso_em timestamp with time zone, revogada_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'somente admin lista chaves da porta 360' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT c.id, c.nome, c.empresa_id, c.ativo, c.expira_em, c.criado_em, c.ultimo_acesso_em, c.revogada_em
      FROM public.indicadores_360_chaves c
     ORDER BY c.criado_em DESC;
END $function$
