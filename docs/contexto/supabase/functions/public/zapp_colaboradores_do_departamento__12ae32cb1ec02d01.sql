CREATE OR REPLACE FUNCTION public.zapp_colaboradores_do_departamento()
 RETURNS TABLE(usuario_id uuid, nome text, email text, telefone text, departamento text, grupo text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT p.id,
         p.display_name,
         p.email,
         nullif(btrim(p.phone), ''),
         d.name,
         (SELECT g.nome FROM public.zapp_grupos_trabalho g WHERE g.id = public.zapp_grupo_do_colaborador(p.id))
    FROM public.profiles p
    LEFT JOIN public.team_members tm ON tm.user_id = p.id
    LEFT JOIN public.departments d ON d.id = tm.department_id
   WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
   ORDER BY d.name NULLS LAST, p.display_name NULLS LAST;
$function$
