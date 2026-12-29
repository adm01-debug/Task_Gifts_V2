# public.user_two_factor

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
| 3 | `totp_secret` | `text` | sim |  |  |  |
| 4 | `is_enabled` | `boolean` | não | `false` |  |  |
| 5 | `backup_codes` | `text[]` | sim |  |  |  |
| 6 | `verified_at` | `timestamp with time zone` | sim |  |  |  |
| 7 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `recovery_codes_hashed` | `text[]` | sim |  |  | SHA-256 (hex) dos códigos de recuperação. Consumido uma vez por uso; o texto claro só é devolvido no setup. |
| 10 | `failed_attempts` | `integer` | não | `0` |  | Tentativas de código inválidas desde o último sucesso. 5 falhas travam por 15 minutos. |
| 11 | `locked_until` | `timestamp with time zone` | sim |  |  |  |
| 12 | `last_verified_at` | `timestamp with time zone` | sim |  |  | Último código válido apresentado. Desativar o 2FA exige um código válido nos 5 minutos anteriores. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| user_two_factor_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| user_two_factor_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| user_two_factor_user_id_key | UNIQUE | `UNIQUE (user_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| user_two_factor_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX user_two_factor_pkey ON public.user_two_factor USING btree (id)` |
| user_two_factor_user_id_key | btree | user_id | sim | sim |  | `CREATE UNIQUE INDEX user_two_factor_user_id_key ON public.user_two_factor USING btree (user_id)` |


## Policies (RLS)

### `Users can insert their own 2FA settings`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(auth.uid() = user_id)` |

### `Users can update their own 2FA settings`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(auth.uid() = user_id)` |
| WITH CHECK |  |

### `Users can view their own 2FA settings`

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
| update_user_two_factor_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_esvaziar | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |


Grants por coluna:

| coluna | role | privilégios |
|---|---|---|
| created_at | authenticated | SELECT |
| id | authenticated | SELECT |
| is_enabled | authenticated | SELECT |
| updated_at | authenticated | SELECT |
| user_id | authenticated | SELECT |
| verified_at | authenticated | SELECT |
