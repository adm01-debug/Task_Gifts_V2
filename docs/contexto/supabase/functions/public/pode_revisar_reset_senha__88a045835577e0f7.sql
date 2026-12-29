CREATE OR REPLACE FUNCTION public.pode_revisar_reset_senha(p_alvo uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND p_alvo IS NOT NULL
     AND public._two_factor_sessao_liberada()
     AND (
       public.has_role(auth.uid(), 'admin'::app_role)
       OR (
             p_alvo <> auth.uid()
         AND NOT public.has_role(p_alvo, 'admin'::app_role)
         AND NOT public.has_role(p_alvo, 'manager'::app_role)
         AND NOT EXISTS (
               SELECT 1 FROM public.team_members tx
                WHERE tx.user_id = p_alvo AND tx.is_manager = true)
         AND EXISTS (
               SELECT 1
                 FROM public.team_members tm1
                 JOIN public.team_members tm2 ON tm2.department_id = tm1.department_id
                WHERE tm1.user_id = auth.uid()
                  AND tm1.is_manager = true
                  AND tm2.user_id = p_alvo)
       )
     );
$function$
