# public.power_ups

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
| 2 | `slug` | `text` | não |  |  |  |
| 3 | `name` | `text` | não |  |  |  |
| 4 | `description` | `text` | não |  |  |  |
| 5 | `icon` | `text` | não |  |  |  |
| 6 | `multiplier` | `numeric(4,2)` | não |  |  |  |
| 7 | `duration_minutes` | `integer` | não |  |  |  |
| 8 | `cost_coins` | `integer` | não |  |  |  |
| 9 | `color` | `text` | não |  |  |  |
| 10 | `gradient` | `text` | não |  |  |  |
| 11 | `is_active` | `boolean` | não | `true` |  |  |
| 12 | `order_index` | `integer` | não | `0` |  |  |
| 13 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| power_ups_cost_coins_check | CHECK | `CHECK (cost_coins > 0)` |  |  | sim |
| power_ups_duration_minutes_check | CHECK | `CHECK (duration_minutes >= 5 AND duration_minutes <= 1440)` |  |  | sim |
| power_ups_multiplier_check | CHECK | `CHECK (multiplier > 1::numeric AND multiplier <= 2::numeric)` |  |  | sim |
| power_ups_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| power_ups_slug_key | UNIQUE | `UNIQUE (slug)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.user_power_ups | user_power_ups_power_up_id_fkey | power_up_id | RESTRICT |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| power_ups_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX power_ups_pkey ON public.power_ups USING btree (id)` |
| power_ups_slug_key | btree | slug | sim | sim |  | `CREATE UNIQUE INDEX power_ups_slug_key ON public.power_ups USING btree (slug)` |


## Policies (RLS)

### `power_ups ativos para logado`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(is_active OR has_role(auth.uid(), 'admin'::app_role))` |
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
