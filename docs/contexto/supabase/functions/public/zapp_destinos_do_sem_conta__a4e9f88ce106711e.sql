CREATE OR REPLACE FUNCTION public.zapp_destinos_do_sem_conta(_colaborador_id uuid)
 RETURNS TABLE(ordem integer, canal text, destino text, grupo_id uuid, motivo text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_linha public.colaboradores_sem_conta;
  v_grupo uuid;
  v_grupo_nome text;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)) THEN
    RAISE EXCEPTION 'somente administracao consulta destinos'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_linha
    FROM public.colaboradores_sem_conta c
   WHERE c.id = _colaborador_id;

  IF NOT FOUND OR NOT v_linha.ativo THEN
    RETURN QUERY SELECT 3, 'nenhum'::text, NULL::text, NULL::uuid,
      'colaborador sem conta inativo ou inexistente'::text;
    RETURN;
  END IF;

  IF v_linha.telefone_e164 IS NOT NULL THEN
    RETURN QUERY SELECT 1, 'contato'::text, v_linha.telefone_e164, NULL::uuid,
      'telefone do colaborador no Departamento Pessoal'::text;
    RETURN;
  END IF;

  v_grupo := public.zapp_grupo_do_departamento(v_linha.departamento_id);

  IF v_grupo IS NOT NULL THEN
    SELECT g.nome INTO v_grupo_nome FROM public.zapp_grupos_trabalho g WHERE g.id = v_grupo;
    RETURN QUERY SELECT 2, 'grupo'::text, v_grupo_nome, v_grupo,
      'sem telefone: o aviso vai ao grupo do departamento'::text;
    RETURN;
  END IF;

  RETURN QUERY SELECT 3, 'nenhum'::text, NULL::text, NULL::uuid,
    'departamento sem grupo de trabalho ativo no Zapp'::text;
END;
$function$
