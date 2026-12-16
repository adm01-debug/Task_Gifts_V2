-- A tela do aviso precisa saber a qual departamento cada colaborador pertence
-- pelo id, e nao so pelo nome: e' o id que casa o grupo de trabalho com as
-- pessoas que vao receber. O retorno ganha uma coluna.
DROP FUNCTION IF EXISTS public.zapp_colaboradores_do_departamento();
CREATE FUNCTION public.zapp_colaboradores_do_departamento()
RETURNS TABLE (
  usuario_id      uuid,
  nome            text,
  email           text,
  telefone        text,
  departamento    text,
  departamento_id uuid,
  grupo           text,
  sem_conta       boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

COMMENT ON FUNCTION public.zapp_colaboradores_do_departamento() IS
  'Colaborador (com ou sem conta) com o departamento (nome e id) e o grupo de trabalho que recebe o aviso dele.';

GRANT EXECUTE ON FUNCTION public.zapp_colaboradores_do_departamento() TO authenticated;
GRANT EXECUTE ON FUNCTION public.zapp_colaboradores_do_departamento() TO service_role;
REVOKE ALL ON FUNCTION public.zapp_colaboradores_do_departamento() FROM PUBLIC, anon;