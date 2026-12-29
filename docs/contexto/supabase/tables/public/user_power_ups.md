# public.user_power_ups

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
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `user_id` | `uuid` | não |  |  |  |
| 3 | `power_up_id` | `uuid` | não |  |  |  |
| 4 | `multiplier` | `numeric(4,2)` | não |  |  |  |
| 5 | `cost_coins` | `integer` | não |  |  |  |
| 6 | `activated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 7 | `expires_at` | `timestamp with time zone` | não |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| user_power_ups_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| user_power_ups_power_up_id_fkey | FOREIGN KEY | `FOREIGN KEY (power_up_id) REFERENCES power_ups(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| user_power_ups_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| user_power_ups_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX user_power_ups_pkey ON public.user_power_ups USING btree (id)` |
| user_power_ups_user_expira_idx | btree | user_id, expires_at | não | sim |  | `CREATE INDEX user_power_ups_user_expira_idx ON public.user_power_ups USING btree (user_id, expires_at DESC)` |


## Policies (RLS)

### `user_power_ups do proprio usuario`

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
