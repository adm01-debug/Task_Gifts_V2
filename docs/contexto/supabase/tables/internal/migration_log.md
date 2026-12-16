# _internal.migration_log

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | não |
| RLS forçado (owner) | não |
| policies | 0 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `versao` | `text` | não |  |  |  |
| 2 | `arquivo` | `text` | não |  |  |  |
| 3 | `aplicada_em` | `timestamp with time zone` | não | `now()` |  |  |
| 4 | `origem` | `text` | não | `'manual'::text` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| migration_log_pkey | PRIMARY KEY | `PRIMARY KEY (versao)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| migration_log_pkey | btree | versao | sim | sim |  | `CREATE UNIQUE INDEX migration_log_pkey ON _internal.migration_log USING btree (versao)` |


## Policies (RLS)

> ⚠️ RLS **desabilitado** nesta tabela.



## Triggers

_nenhum_


## Grants

_nenhum_
