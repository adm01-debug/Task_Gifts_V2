CREATE OR REPLACE FUNCTION public.zapp_colaboradores_do_departamento()
 RETURNS TABLE(usuario_id uuid, nome text, email text, telefone text, departamento text, departamento_id uuid, grupo text, sem_conta boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT p.id,
         p.display_name,
         p.email,
         nullif(btrim(p.phone), ''),
         d.name,
         tm.department_id,
         (SELECT g.nome FROM public.zapp_grupos_trabalho g WHERE g.id = public.zapp_grupo_do_colaborador(p.id)),
         false
    FROM public.profiles p
    LEFT JOIN public.team_members tm ON tm.user_id = p.id
    LEFT JOIN public.departments d ON d.id = tm.department_id
   WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
  UNION ALL
  SELECT c.id,
         c.nome,
         c.email,
         c.telefone_e164,
         d.name,
         c.departamento_id,
         (SELECT g.nome FROM public.zapp_grupos_trabalho g WHERE g.id = public.zapp_grupo_do_departamento(c.departamento_id)),
         true
    FROM public.colaboradores_sem_conta c
    JOIN public.departments d ON d.id = c.departamento_id
   WHERE c.ativo
     AND public.has_role(auth.uid(), 'admin'::public.app_role)
   ORDER BY 5 NULLS LAST, 2 NULLS LAST;
$function$
