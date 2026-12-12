CREATE OR REPLACE FUNCTION public.rbac_set_user_roles(p_user_id uuid, p_roles app_role[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Apenas administradores podem alterar papéis.
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Permissão negada: apenas administradores podem alterar papéis de usuário.'
      USING ERRCODE = '42501';
  END IF;

  -- Atomicamente: remove todos os papéis e reinsere os novos.
  DELETE FROM public.user_roles WHERE user_id = p_user_id;

  IF array_length(p_roles, 1) IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    SELECT p_user_id, r
    FROM unnest(p_roles) AS r;
  END IF;
END;
$function$
