# public.indicadores_360_chaves

> Chaves de leitura da porta indicadores-360 (Q70). Uma por consumidor; guarda só o hash sha256.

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
| 2 | `nome` | `text` | não |  |  |  |
| 3 | `empresa_id` | `text` | sim |  |  |  |
| 4 | `chave_hash` | `text` | não |  |  | sha256 do segredo. O valor em claro nunca entra no banco deste sistema. |
| 5 | `ativo` | `boolean` | não | `true` |  |  |
| 6 | `expira_em` | `timestamp with time zone` | sim |  |  |  |
| 7 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `revogada_em` | `timestamp with time zone` | sim |  |  |  |
| 9 | `ultimo_acesso_em` | `timestamp with time zone` | sim |  |  | Ultima chamada aceita da porta indicadores-360 com esta chave (E338). |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| indicadores_360_chaves_chave_hash_key | UNIQUE | `UNIQUE (chave_hash)` |  |  | sim |
| indicadores_360_chaves_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| indicadores_360_chaves_chave_hash_key | btree | chave_hash | sim | sim |  | `CREATE UNIQUE INDEX indicadores_360_chaves_chave_hash_key ON public.indicadores_360_chaves USING btree (chave_hash)` |
| indicadores_360_chaves_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX indicadores_360_chaves_pkey ON public.indicadores_360_chaves USING btree (id)` |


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
