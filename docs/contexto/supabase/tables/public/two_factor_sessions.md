# public.two_factor_sessions

> Sessões de auth que já apresentaram o segundo fator. Escrita só por RPC SECURITY DEFINER; sem policy, logo nenhum cliente lê ou grava direto.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 0 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `user_id` | `uuid` | não |  |  |  |
| 3 | `session_id` | `text` | não |  |  |  |
| 4 | `verified_at` | `timestamp with time zone` | não | `now()` |  |  |
| 5 | `expires_at` | `timestamp with time zone` | não |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| two_factor_sessions_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| two_factor_sessions_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| two_factor_sessions_user_id_session_id_key | UNIQUE | `UNIQUE (user_id, session_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| two_factor_sessions_expira_idx | btree | expires_at | não | sim |  | `CREATE INDEX two_factor_sessions_expira_idx ON public.two_factor_sessions USING btree (expires_at)` |
| two_factor_sessions_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX two_factor_sessions_pkey ON public.two_factor_sessions USING btree (id)` |
| two_factor_sessions_user_id_session_id_key | btree | user_id, session_id | sim | sim |  | `CREATE UNIQUE INDEX two_factor_sessions_user_id_session_id_key ON public.two_factor_sessions USING btree (user_id, session_id)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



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
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
