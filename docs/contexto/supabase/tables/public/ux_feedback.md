# public.ux_feedback

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 3 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `user_id` | `uuid` | não |  |  |  |
| 3 | `ajudou` | `boolean` | não |  |  |  |
| 4 | `route_pattern` | `text` | não |  |  |  |
| 5 | `viewport` | `text` | sim |  |  |  |
| 6 | `release` | `text` | sim |  |  |  |
| 7 | `comentario` | `text` | sim |  |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ux_feedback_comentario_tamanho | CHECK | `CHECK (comentario IS NULL OR char_length(comentario) <= 280)` |  |  | sim |
| ux_feedback_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| ux_feedback_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| ux_feedback_autor_idx | btree | user_id | não | sim |  | `CREATE INDEX ux_feedback_autor_idx ON public.ux_feedback USING btree (user_id)` |
| ux_feedback_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ux_feedback_pkey ON public.ux_feedback USING btree (id)` |
| ux_feedback_rota_idx | btree | route_pattern, created_at | não | sim |  | `CREATE INDEX ux_feedback_rota_idx ON public.ux_feedback USING btree (route_pattern, created_at DESC)` |


## Policies (RLS)

### `ux_feedback_delete_proprio`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((user_id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role))` |
| WITH CHECK |  |

### `ux_feedback_insert_proprio`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(user_id = auth.uid())` |

### `ux_feedback_select_proprio`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((user_id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role))` |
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
