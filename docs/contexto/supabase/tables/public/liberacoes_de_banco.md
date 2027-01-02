# public.liberacoes_de_banco

> Trilha permanente de liberacoes de banco (quem liberou, qual PR, qual commit, com que evidencia). Substitui a descricao efemera do status de commit.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `pr_numero` | `integer` | não |  |  |  |
| 3 | `commit_sha` | `text` | não |  |  |  |
| 4 | `ambiente` | `text` | não | `'producao'::text` |  |  |
| 5 | `motivo` | `text` | não |  |  |  |
| 6 | `evidencia` | `text` | não |  |  | Prova citada na liberacao: saida de CI, resultado de consulta, nome do workflow. |
| 7 | `autor` | `text` | não |  |  |  |
| 8 | `autor_id` | `uuid` | sim |  |  |  |
| 9 | `migrations_aplicadas` | `text[]` | não | `'{}'::text[]` |  | Nomes dos arquivos de migration cobertos por esta liberacao. |
| 10 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| liberacoes_de_banco_ambiente_check | CHECK | `CHECK (ambiente = ANY (ARRAY['producao'::text, 'homologacao'::text, 'local'::text]))` |  |  | sim |
| liberacoes_de_banco_autor_id_fkey | FOREIGN KEY | `FOREIGN KEY (autor_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| liberacoes_de_banco_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| liberacoes_de_banco_criado_em_idx | btree | criado_em | não | sim |  | `CREATE INDEX liberacoes_de_banco_criado_em_idx ON public.liberacoes_de_banco USING btree (criado_em DESC)` |
| liberacoes_de_banco_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX liberacoes_de_banco_pkey ON public.liberacoes_de_banco USING btree (id)` |
| liberacoes_de_banco_pr_commit_key | btree | pr_numero, commit_sha | sim | sim |  | `CREATE UNIQUE INDEX liberacoes_de_banco_pr_commit_key ON public.liberacoes_de_banco USING btree (pr_numero, commit_sha)` |


## Policies (RLS)

### `liberacoes_de_banco_admin_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |

### `liberacoes_de_banco_admin_registra`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) AND (autor_id = auth.uid()))` |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | INSERT, SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
