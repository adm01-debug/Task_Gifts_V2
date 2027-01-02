# public.tarefa_pontuada

> E289: um registro por tarefa concluida em outro sistema. Guarda origem, identificador, colaborador, data da conclusao, pontos e resultado; nunca o conteudo da tarefa. Unico por origem + identificador: a mesma conclusao nao pontua duas vezes.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `evento_id` | `uuid` | não |  |  |  |
| 3 | `origem` | `text` | não |  |  | Sistema dono da tarefa (ex.: promo-tarefas, zapp). O mesmo identificador em outra origem e outra tarefa. |
| 4 | `tarefa_id` | `text` | não |  |  |  |
| 5 | `tarefa_dono_id` | `uuid` | sim |  |  |  |
| 6 | `external_task_id` | `uuid` | sim |  |  |  |
| 7 | `user_id` | `uuid` | sim |  |  |  |
| 8 | `concluida_em` | `timestamp with time zone` | não |  |  |  |
| 9 | `xp` | `integer` | não | `0` |  |  |
| 10 | `coins` | `integer` | não | `0` |  |  |
| 11 | `resultado` | `text` | não |  |  | pontuado = pontos lancados; nao_pontuado = conclusao registrada com motivo em `motivo` (sem_responsavel, sem_regra, fora_do_limite, origem_propria). |
| 12 | `motivo` | `text` | sim |  |  |  |
| 13 | `criada_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| tarefa_pontuada_coins_check | CHECK | `CHECK (coins >= 0)` |  |  | sim |
| tarefa_pontuada_evento_key | UNIQUE | `UNIQUE (evento_id)` |  |  | sim |
| tarefa_pontuada_origem_tarefa_key | UNIQUE | `UNIQUE (origem, tarefa_id)` |  |  | sim |
| tarefa_pontuada_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| tarefa_pontuada_resultado_check | CHECK | `CHECK (resultado = ANY (ARRAY['pontuado'::text, 'nao_pontuado'::text]))` |  |  | sim |
| tarefa_pontuada_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| tarefa_pontuada_xp_check | CHECK | `CHECK (xp >= 0)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| tarefa_pontuada_evento_key | btree | evento_id | sim | sim |  | `CREATE UNIQUE INDEX tarefa_pontuada_evento_key ON public.tarefa_pontuada USING btree (evento_id)` |
| tarefa_pontuada_origem_tarefa_key | btree | origem, tarefa_id | sim | sim |  | `CREATE UNIQUE INDEX tarefa_pontuada_origem_tarefa_key ON public.tarefa_pontuada USING btree (origem, tarefa_id)` |
| tarefa_pontuada_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX tarefa_pontuada_pkey ON public.tarefa_pontuada USING btree (id)` |
| tarefa_pontuada_user_idx | btree | user_id, concluida_em | não | sim |  | `CREATE INDEX tarefa_pontuada_user_idx ON public.tarefa_pontuada USING btree (user_id, concluida_em DESC)` |


## Policies (RLS)

### `tarefa_pontuada_dono_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(user_id = auth.uid())` |
| WITH CHECK |  |

### `tarefa_pontuada_gestor_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
