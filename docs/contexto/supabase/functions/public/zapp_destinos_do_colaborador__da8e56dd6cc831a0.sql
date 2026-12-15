CREATE OR REPLACE FUNCTION public.zapp_destinos_do_colaborador(_usuario_id uuid)
 RETURNS TABLE(ordem integer, canal text, destino text, grupo_id uuid, motivo text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_telefone text;
  v_grupo    uuid;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
          OR _usuario_id = auth.uid()) THEN
    RAISE EXCEPTION 'somente administracao consulta destinos de outro colaborador'
      USING ERRCODE = '42501';
  END IF;

  SELECT nullif(btrim(p.phone), '') INTO v_telefone
    FROM public.profiles p WHERE p.id = _usuario_id;

  IF v_telefone IS NOT NULL THEN
    RETURN QUERY SELECT 1, 'contato'::text, v_telefone, NULL::uuid,
                        'telefone cadastrado no perfil'::text;
    RETURN;
  END IF;

  v_grupo := public.zapp_grupo_do_colaborador(_usuario_id);

  IF v_grupo IS NOT NULL THEN
    RETURN QUERY
      SELECT 2, 'grupo'::text, g.group_key, g.id,
             'sem telefone: o aviso vai ao grupo do departamento'::text
        FROM public.zapp_grupos_trabalho g WHERE g.id = v_grupo;
    RETURN;
  END IF;

  RETURN QUERY SELECT 3, 'nenhum'::text, NULL::text, NULL::uuid,
    CASE
      WHEN EXISTS (SELECT 1 FROM public.colaborador_grupo_suprimento s
                    WHERE s.usuario_id = _usuario_id)
        THEN 'colaborador pediu para nao receber no grupo'::text
      WHEN NOT EXISTS (SELECT 1 FROM public.team_members tm
                        WHERE tm.user_id = _usuario_id)
        THEN 'colaborador sem departamento: nao existe grupo de destino'::text
      ELSE 'departamento sem grupo de trabalho ativo no Zapp'::text
    END;
END;
$function$
