CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
  -- Papel privilegiado do próprio chamador exige o segundo fator, se ele tiver.
  AND (
    _role NOT IN ('admin', 'manager')
    OR _user_id IS DISTINCT FROM auth.uid()
    OR public._two_factor_sessao_liberada()
  )
$function$
