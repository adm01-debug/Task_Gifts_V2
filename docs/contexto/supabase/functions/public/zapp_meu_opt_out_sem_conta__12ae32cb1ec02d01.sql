CREATE OR REPLACE FUNCTION public.zapp_meu_opt_out_sem_conta()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT coalesce(bool_or(c.opt_out_grupo), false)
    FROM public.colaboradores_sem_conta c
   WHERE lower(c.email) = lower(coalesce(auth.jwt() ->> 'email', ''));
$function$
