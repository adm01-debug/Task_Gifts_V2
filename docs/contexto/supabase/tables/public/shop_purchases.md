# public.shop_purchases

> Compras da loja. Só a função purchase_shop_reward (SECURITY DEFINER) escreve; o cliente não insere/edita/apaga.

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
| 3 | `reward_id` | `uuid` | não |  |  |  |
| 4 | `status` | `purchase_status` | não | `'pending'::purchase_status` |  |  |
| 5 | `quantity` | `integer` | não | `1` |  |  |
| 6 | `total_coins` | `integer` | não |  |  |  |
| 7 | `notes` | `text` | sim |  |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `processed_at` | `timestamp with time zone` | sim |  |  |  |
| 10 | `processed_by` | `uuid` | sim |  |  |  |
| 11 | `approval_status` | `text` | não | `'pending'::text` |  |  |
| 12 | `approved_by` | `uuid` | sim |  |  |  |
| 13 | `approval_reason` | `text` | sim |  |  |  |
| 14 | `risk_score` | `numeric` | sim |  |  |  |
| 15 | `risk_flags` | `jsonb` | sim | `'[]'::jsonb` |  |  |
| 16 | `risk_level` | `text` | sim |  |  |  |
| 17 | `risk_factors` | `jsonb` | não | `'[]'::jsonb` |  |  |
| 18 | `ai_summary` | `text` | sim |  |  |  |
| 19 | `risk_analyzed_at` | `timestamp with time zone` | sim |  |  |  |
| 20 | `requires_dual_approval` | `boolean` | não | `false` |  |  |
| 21 | `first_approver_id` | `uuid` | sim |  |  |  |
| 22 | `request_id` | `uuid` | sim |  |  | Chave de idempotencia enviada por purchase_shop_reward: repetir a mesma chave devolve a compra original em vez de cobrar de novo. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| shop_purchases_approval_status_check | CHECK | `CHECK (approval_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'auto_approved'::text]))` |  |  | sim |
| shop_purchases_approved_by_fkey | FOREIGN KEY | `FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| shop_purchases_first_approver_id_fkey | FOREIGN KEY | `FOREIGN KEY (first_approver_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| shop_purchases_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| shop_purchases_reward_id_fkey | FOREIGN KEY | `FOREIGN KEY (reward_id) REFERENCES shop_rewards(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| shop_purchases_risk_level_check | CHECK | `CHECK (risk_level = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text]))` |  |  | sim |
| shop_purchases_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.purchase_approvals | purchase_approvals_purchase_id_fkey | purchase_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_shop_purchases_reward_id | btree | reward_id | não | sim |  | `CREATE INDEX idx_shop_purchases_reward_id ON public.shop_purchases USING btree (reward_id)` |
| idx_shop_purchases_status_risk | btree | status, risk_score | não | sim |  | `CREATE INDEX idx_shop_purchases_status_risk ON public.shop_purchases USING btree (status, risk_score DESC)` |
| idx_shop_purchases_user_id | btree | user_id | não | sim |  | `CREATE INDEX idx_shop_purchases_user_id ON public.shop_purchases USING btree (user_id)` |
| shop_purchases_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX shop_purchases_pkey ON public.shop_purchases USING btree (id)` |
| shop_purchases_user_request_id_key | btree | user_id, request_id | sim | sim | `(request_id IS NOT NULL)` | `CREATE UNIQUE INDEX shop_purchases_user_request_id_key ON public.shop_purchases USING btree (user_id, request_id) WHERE (request_id IS NOT NULL)` |


## Policies (RLS)

### `Admins can update purchases`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))` |
| WITH CHECK |  |

### `Admins can view all purchases`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))` |
| WITH CHECK |  |

### `Users can view own purchases`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(auth.uid() = user_id)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| dois_fatores_guarda_valor | BEFORE | INSERT OR DELETE OR UPDATE | ROW | enabled | public._two_factor_guarda_porta_de_valor |
| trg_log_purchase_requested | AFTER | INSERT | ROW | enabled | public.log_purchase_requested |
| trg_shop_purchases_concede_titulos | AFTER | INSERT | ROW | enabled | public.shop_purchases_concede_titulos |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_esvaziar | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
