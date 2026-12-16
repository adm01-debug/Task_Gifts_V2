select d.name as departamento,
       (select count(*) from public.zapp_grupos_trabalho g where g.departamento_id=d.id and g.ativo) as grupos_ativos,
       (select count(*) from public.team_members t where t.department_id=d.id) as com_conta,
       (select count(*) from public.colaboradores_sem_conta c where c.departamento_id=d.id and c.ativo) as sem_conta
from public.departments d order by d.name