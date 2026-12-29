# public.lucky_drop_claims

> Aberturas do lucky drop. O valor e a raridade sao decididos por open_lucky_drop, nunca pelo cliente.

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
| 3 | `request_id` | `uuid` | sim |  |  |  |
| 4 | `reward_type` | `text` | não |  |  |  |
| 5 | `amount` | `integer` | não |  |  |  |
| 6 | `rarity` | `text` | não |  |  |  |
| 7 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| lucky_drop_claims_amount_check | CHECK | `CHECK (amount > 0)` |  |  | sim |
| lucky_drop_claims_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| lucky_drop_claims_rarity_check | CHECK | `CHECK (rarity = ANY (ARRAY['common'::text, 'rare'::text, 'epic'::text, 'legendary'::text]))` |  |  | sim |
| lucky_drop_claims_reward_type_check | CHECK | `CHECK (reward_type = ANY (ARRAY['xp'::text, 'coins'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| lucky_drop_claims_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX lucky_drop_claims_pkey ON public.lucky_drop_claims USING btree (id)` |
| lucky_drop_claims_user_created_idx | btree | user_id, created_at | não | sim |  | `CREATE INDEX lucky_drop_claims_user_created_idx ON public.lucky_drop_claims USING btree (user_id, created_at DESC)` |
| lucky_drop_claims_user_request_id_key | btree | user_id, request_id | sim | sim | `(request_id IS NOT NULL)` | `CREATE UNIQUE INDEX lucky_drop_claims_user_request_id_key ON public.lucky_drop_claims USING btree (user_id, request_id) WHERE (request_id IS NOT NULL)` |


## Policies (RLS)

### `lucky_drop_claims_select_own`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(auth.uid() = user_id)` |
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
