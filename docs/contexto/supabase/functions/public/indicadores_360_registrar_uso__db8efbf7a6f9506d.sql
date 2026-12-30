CREATE OR REPLACE FUNCTION public.indicadores_360_registrar_uso(p_chave text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  UPDATE public.indicadores_360_chaves SET ultimo_acesso_em = now()
   WHERE chave_hash = encode(extensions.digest(p_chave, 'sha256'), 'hex')
     AND ativo
     AND revogada_em IS NULL
     AND (expira_em IS NULL OR expira_em > now());
  RETURN FOUND;
END $function$
