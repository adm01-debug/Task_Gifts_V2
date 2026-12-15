# public.tarefa_evento_estado

> Maior versao_dono aplicada por tarefa do dono: evento de versao menor/igual nao repete efeito economico.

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
| 2 | `versao_aplicada` | `integer` | não |  |  |  |
| 3 | `ultimo_evento_id` | `uuid` | sim |  |  |  |
| 4 | `ultimo_tipo` | `text` | sim |  |  |  |
| 5 | `atualizado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| tarefa_evento_estado_pkey | PRIMARY KEY | `PRIMARY KEY (tarefa_dono_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| tarefa_evento_estado_pkey | btree | tarefa_dono_id | sim | sim |  | `CREATE UNIQUE INDEX tarefa_evento_estado_pkey ON public.tarefa_evento_estado USING btree (tarefa_dono_id)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
