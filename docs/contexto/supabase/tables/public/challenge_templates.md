# public.challenge_templates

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
| 2 | `type` | `text` | não |  |  |  |
| 3 | `title` | `text` | não |  |  |  |
| 4 | `description` | `text` | sim |  |  |  |
| 5 | `icon` | `text` | sim |  |  |  |
| 6 | `target` | `integer` | não | `1` |  |  |
| 7 | `xp_reward` | `integer` | não | `0` |  |  |
| 8 | `coin_reward` | `integer` | não | `0` |  |  |
| 9 | `difficulty` | `text` | não | `'easy'::text` |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| challenge_templates_difficulty | CHECK | `CHECK (difficulty = ANY (ARRAY['easy'::text, 'medium'::text, 'hard'::text]))` |  |  | sim |
| challenge_templates_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| challenge_templates_unique | UNIQUE | `UNIQUE (type, title)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| challenge_templates_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX challenge_templates_pkey ON public.challenge_templates USING btree (id)` |
| challenge_templates_unique | btree | type, title | sim | sim |  | `CREATE UNIQUE INDEX challenge_templates_unique ON public.challenge_templates USING btree (type, title)` |


## Policies (RLS)

### `Users can read challenge templates`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `true` |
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
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
