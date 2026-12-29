# public.colaboradores_sem_conta

> Colaborador do Departamento Pessoal sem conta no Task Gifts. O aviso individual vai ao telefone; sem telefone ou com opt_out, ao grupo do departamento.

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
| 2 | `dp_colaborador_id` | `uuid` | sim |  |  |  |
| 3 | `departamento_id` | `uuid` | não |  |  |  |
| 4 | `nome` | `text` | não |  |  |  |
| 5 | `email` | `text` | não |  |  |  |
| 6 | `telefone_e164` | `text` | sim |  |  |  |
| 7 | `user_id` | `uuid` | sim |  |  |  |
| 8 | `opt_out_grupo` | `boolean` | não | `false` |  |  |
| 9 | `origem` | `text` | não | `'departamento_pessoal'::text` |  |  |
| 10 | `ativo` | `boolean` | não | `true` |  |  |
| 11 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 12 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| colaboradores_sem_conta_departamento_id_fkey | FOREIGN KEY | `FOREIGN KEY (departamento_id) REFERENCES departments(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| colaboradores_sem_conta_dp_colaborador_id_key | UNIQUE | `UNIQUE (dp_colaborador_id)` |  |  | sim |
| colaboradores_sem_conta_email_valido | CHECK | `CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'::text)` |  |  | sim |
| colaboradores_sem_conta_nome_tamanho | CHECK | `CHECK (char_length(btrim(nome)) >= 2 AND char_length(btrim(nome)) <= 80)` |  |  | sim |
| colaboradores_sem_conta_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| colaboradores_sem_conta_telefone_e164 | CHECK | `CHECK (telefone_e164 IS NULL OR telefone_e164 ~ '^\+[1-9][0-9]{9,14}$'::text)` |  |  | sim |
| colaboradores_sem_conta_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.zapp_mensagens | zapp_mensagens_colaborador_sem_conta_id_fkey | colaborador_sem_conta_id | SET NULL |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| colaboradores_sem_conta_departamento_idx | btree | departamento_id | não | sim | `ativo` | `CREATE INDEX colaboradores_sem_conta_departamento_idx ON public.colaboradores_sem_conta USING btree (departamento_id) WHERE ativo` |
| colaboradores_sem_conta_dp_colaborador_id_key | btree | dp_colaborador_id | sim | sim |  | `CREATE UNIQUE INDEX colaboradores_sem_conta_dp_colaborador_id_key ON public.colaboradores_sem_conta USING btree (dp_colaborador_id)` |
| colaboradores_sem_conta_email_idx | btree |  | sim | sim |  | `CREATE UNIQUE INDEX colaboradores_sem_conta_email_idx ON public.colaboradores_sem_conta USING btree (lower(email))` |
| colaboradores_sem_conta_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX colaboradores_sem_conta_pkey ON public.colaboradores_sem_conta USING btree (id)` |


## Policies (RLS)

### `colaboradores_sem_conta_dono`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((user_id = auth.uid()) OR (lower(email) = lower(COALESCE((auth.jwt() ->> 'email'::text), ''::text))))` |
| WITH CHECK |  |

### `colaboradores_sem_conta_gestor`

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
| colaboradores_sem_conta_touch | BEFORE | UPDATE | ROW | enabled | public.colaboradores_sem_conta_touch |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_esvaziar | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
