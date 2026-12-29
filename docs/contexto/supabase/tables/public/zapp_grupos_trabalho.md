# public.zapp_grupos_trabalho

> Grupos de WhatsApp de trabalho da Promo Brindes (JID ...@g.us) enderecados pelo Zapp Web V2.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `nome` | `text` | não |  |  |  |
| 3 | `group_key` | `text` | não |  |  |  |
| 4 | `jid` | `text` | não |  |  |  |
| 5 | `departamento_id` | `uuid` | sim |  |  |  |
| 6 | `ativo` | `boolean` | não | `true` |  |  |
| 7 | `observacao` | `text` | sim |  |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| zapp_grupos_trabalho_chave_formato | CHECK | `CHECK (group_key ~ '^[a-z0-9][a-z0-9_-]{1,79}$'::text)` |  |  | sim |
| zapp_grupos_trabalho_departamento_id_fkey | FOREIGN KEY | `FOREIGN KEY (departamento_id) REFERENCES departments(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| zapp_grupos_trabalho_group_key_unico | UNIQUE | `UNIQUE (group_key)` |  |  | sim |
| zapp_grupos_trabalho_jid_formato | CHECK | `CHECK (jid ~ '^[0-9]{10,25}(-[0-9]{1,25})?@g\.us$'::text)` |  |  | sim |
| zapp_grupos_trabalho_nome_tamanho | CHECK | `CHECK (length(btrim(nome)) >= 2 AND length(btrim(nome)) <= 80)` |  |  | sim |
| zapp_grupos_trabalho_nome_unico | UNIQUE | `UNIQUE (nome)` |  |  | sim |
| zapp_grupos_trabalho_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.zapp_mensagens | zapp_mensagens_grupo_id_fkey | grupo_id | SET NULL |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| zapp_grupos_trabalho_group_key_unico | btree | group_key | sim | sim |  | `CREATE UNIQUE INDEX zapp_grupos_trabalho_group_key_unico ON public.zapp_grupos_trabalho USING btree (group_key)` |
| zapp_grupos_trabalho_nome_unico | btree | nome | sim | sim |  | `CREATE UNIQUE INDEX zapp_grupos_trabalho_nome_unico ON public.zapp_grupos_trabalho USING btree (nome)` |
| zapp_grupos_trabalho_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX zapp_grupos_trabalho_pkey ON public.zapp_grupos_trabalho USING btree (id)` |


## Policies (RLS)

### `grupos zapp atualizacao gestao`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))` |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))` |

### `grupos zapp exclusao admin`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |

### `grupos zapp insercao gestao`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))` |

### `grupos zapp leitura gestao`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_zapp_grupos_trabalho_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_esvaziar | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
