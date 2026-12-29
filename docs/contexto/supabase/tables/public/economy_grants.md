# public.economy_grants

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
| 3 | `kind` | `text` | não |  |  |  |
| 4 | `source_id` | `text` | não |  |  |  |
| 5 | `credit` | `text` | não |  |  |  |
| 6 | `amount` | `integer` | não |  |  |  |
| 7 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `revoked_at` | `timestamp with time zone` | sim |  |  | Quando preenchida, a pontuacao deste evento foi desfeita (tarefa reaberta/cancelada) e o credito pode ser pago de novo. |
| 9 | `revoke_reason` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| economy_grants_amount_check | CHECK | `CHECK (amount >= 0)` |  |  | sim |
| economy_grants_credit_check | CHECK | `CHECK (credit = ANY (ARRAY['xp'::text, 'coins'::text]))` |  |  | sim |
| economy_grants_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| economy_grants_user_id_kind_source_id_credit_key | UNIQUE | `UNIQUE (user_id, kind, source_id, credit)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| economy_grants_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX economy_grants_pkey ON public.economy_grants USING btree (id)` |
| economy_grants_user_id_kind_source_id_credit_key | btree | user_id, kind, source_id, credit | sim | sim |  | `CREATE UNIQUE INDEX economy_grants_user_id_kind_source_id_credit_key ON public.economy_grants USING btree (user_id, kind, source_id, credit)` |
| economy_grants_user_xp_semana_idx | btree | user_id, created_at | não | sim | `(credit = 'xp'::text)` | `CREATE INDEX economy_grants_user_xp_semana_idx ON public.economy_grants USING btree (user_id, created_at) WHERE (credit = 'xp'::text)` |


## Policies (RLS)

### `economy_grants_select_own`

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
| dois_fatores_guarda_valor | BEFORE | INSERT OR DELETE OR UPDATE | ROW | enabled | public._two_factor_guarda_porta_de_valor |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_esvaziar | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
