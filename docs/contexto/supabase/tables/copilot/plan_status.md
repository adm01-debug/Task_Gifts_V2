# copilot.plan_status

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
| 1 | `plan` | `text` | não |  |  |  |
| 2 | `stage` | `integer` | não |  |  |  |
| 3 | `priority` | `text` | sim |  |  |  |
| 4 | `title` | `text` | não |  |  |  |
| 5 | `status` | `text` | não | `'pending'::text` |  |  |
| 6 | `pr` | `text` | sim |  |  |  |
| 7 | `note` | `text` | sim |  |  |  |
| 8 | `updated_at` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| plan_status_pkey | PRIMARY KEY | `PRIMARY KEY (plan, stage)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| plan_status_pkey | btree | plan, stage | sim | sim |  | `CREATE UNIQUE INDEX plan_status_pkey ON copilot.plan_status USING btree (plan, stage)` |


## Policies (RLS)

> ⚠️ RLS **desabilitado** nesta tabela.



## Triggers

_nenhum_


## Grants

_nenhum_
