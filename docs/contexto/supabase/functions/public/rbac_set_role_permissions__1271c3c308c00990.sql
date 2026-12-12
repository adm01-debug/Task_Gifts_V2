CREATE OR REPLACE FUNCTION public.rbac_set_role_permissions(p_role_id uuid, p_permission_ids uuid[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Apenas administradores podem alterar permissões de papel.
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Permissão negada: apenas administradores podem alterar permissões de papel.'
      USING ERRCODE = '42501';
  END IF;

  -- Atomicamente: remove todas as permissões e reinsere as novas.
  DELETE FROM public.role_permissions WHERE role_id = p_role_id;

  IF array_length(p_permission_ids, 1) IS NOT NULL THEN
    INSERT INTO public.role_permissions (role_id, permission_id)
    SELECT p_role_id, pid
    FROM unnest(p_permission_ids) AS pid;
  END IF;
END;
$function$
