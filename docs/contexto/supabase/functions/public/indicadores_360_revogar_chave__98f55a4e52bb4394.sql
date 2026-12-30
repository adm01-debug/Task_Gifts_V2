CREATE OR REPLACE FUNCTION public.indicadores_360_revogar_chave(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'somente admin revoga chave da porta 360' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.indicadores_360_chaves c WHERE c.id = p_id AND c.revogada_em IS NOT NULL) THEN
    RETURN;
  END IF;
  UPDATE public.indicadores_360_chaves
     SET ativo = false, revogada_em = now()
   WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chave da porta 360 nao encontrada' USING ERRCODE = 'P0002';
  END IF;
END $function$
