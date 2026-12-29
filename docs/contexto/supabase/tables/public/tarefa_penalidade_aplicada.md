# public.tarefa_penalidade_aplicada

> Uma linha por tarefa e dia util: garante que a penalidade de atraso nao seja cobrada duas vezes no mesmo dia (reentrega ou evento repetido).

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 0 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `tarefa_dono_id` | `uuid` | não |  |  |  |
| 2 | `dia` | `date` | não |  |  |  |
| 3 | `user_id` | `uuid` | não |  |  |  |
| 4 | `xp_deducted` | `integer` | não |  |  |  |
| 5 | `atraso_horas_uteis` | `numeric` | sim |  |  |  |
| 6 | `evento_id` | `uuid` | sim |  |  |  |
| 7 | `aplicada_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| tarefa_penalidade_aplicada_pkey | PRIMARY KEY | `PRIMARY KEY (tarefa_dono_id, dia)` |  |  | sim |
| tarefa_penalidade_aplicada_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| tarefa_penalidade_aplicada_xp_deducted_check | CHECK | `CHECK (xp_deducted > 0)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| tarefa_penalidade_aplicada_pkey | btree | tarefa_dono_id, dia | sim | sim |  | `CREATE UNIQUE INDEX tarefa_penalidade_aplicada_pkey ON public.tarefa_penalidade_aplicada USING btree (tarefa_dono_id, dia)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_esvaziar | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
