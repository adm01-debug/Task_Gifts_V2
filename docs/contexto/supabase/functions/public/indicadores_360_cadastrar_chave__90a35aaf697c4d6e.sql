CREATE OR REPLACE FUNCTION public.indicadores_360_cadastrar_chave(p_nome text, p_chave text, p_empresa_id text DEFAULT NULL::text, p_expira_em timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'somente admin cadastra chave da porta 360' USING ERRCODE = '42501';
  END IF;
  IF p_nome IS NULL OR length(trim(p_nome)) = 0 THEN
    RAISE EXCEPTION 'nome da chave obrigatorio' USING ERRCODE = '22023';
  END IF;
  IF p_chave IS NULL OR length(p_chave) < 32 THEN
    RAISE EXCEPTION 'chave precisa de pelo menos 32 caracteres' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.indicadores_360_chaves (nome, empresa_id, chave_hash, expira_em)
  VALUES (p_nome, p_empresa_id, encode(extensions.digest(p_chave, 'sha256'), 'hex'), p_expira_em)
  ON CONFLICT (chave_hash) DO UPDATE SET nome = EXCLUDED.nome, ativo = true, expira_em = EXCLUDED.expira_em
  RETURNING id INTO v_id;
  RETURN v_id;
END $function$
