# public.colaborador_vinculo

> De-para entre o colaborador do Departamento Pessoal (ids.dp_colaborador_id) e o perfil daqui. Sem ele o evento de tarefa chega sem dono da pontuacao.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 1 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `dp_colaborador_id` | `uuid` | não |  |  |  |
| 2 | `user_id` | `uuid` | não |  |  |  |
| 3 | `email` | `text` | sim |  |  |  |
| 4 | `vinculado_por` | `uuid` | sim |  |  |  |
| 5 | `vinculado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| colaborador_vinculo_pkey | PRIMARY KEY | `PRIMARY KEY (dp_colaborador_id)` |  |  | sim |
| colaborador_vinculo_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| colaborador_vinculo_pkey | btree | dp_colaborador_id | sim | sim |  | `CREATE UNIQUE INDEX colaborador_vinculo_pkey ON public.colaborador_vinculo USING btree (dp_colaborador_id)` |
| colaborador_vinculo_user_idx | btree | user_id | não | sim |  | `CREATE INDEX colaborador_vinculo_user_idx ON public.colaborador_vinculo USING btree (user_id)` |


## Policies (RLS)

### `colaborador_vinculo_gestor`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))` |
| WITH CHECK |  |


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
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
