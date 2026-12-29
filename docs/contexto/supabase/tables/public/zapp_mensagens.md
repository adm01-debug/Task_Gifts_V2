# public.zapp_mensagens

> Pedido e resposta de cada mensagem enviada ao colaborador pelo Zapp Web V2 (log/outbox).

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
| 2 | `canal` | `text` | não |  |  |  |
| 3 | `destino` | `text` | não |  |  |  |
| 4 | `destino_nome` | `text` | sim |  |  |  |
| 5 | `texto` | `text` | não |  |  |  |
| 6 | `grupo_id` | `uuid` | sim |  |  | Preenchido quando o aviso individual caiu no grupo do departamento. |
| 7 | `usuario_id` | `uuid` | sim |  |  |  |
| 8 | `departamento_id` | `uuid` | sim |  |  |  |
| 9 | `solicitante_id` | `uuid` | sim |  |  |  |
| 10 | `notificacao_id` | `uuid` | sim |  |  |  |
| 11 | `status` | `text` | não | `'pendente'::text` |  | enviado = Zapp aceitou; falhou = Zapp recusou; sem_destino = colaborador sem telefone; zapp_indisponivel = API do Zapp fora do ar ou sem secret. |
| 12 | `erro` | `text` | sim |  |  |  |
| 13 | `id_externo` | `text` | sim |  |  |  |
| 14 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 15 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 16 | `colaborador_sem_conta_id` | `uuid` | sim |  |  | Preenchido quando o aviso foi para alguem que ainda nao tem conta no Task Gifts. |
| 17 | `saiu_do_servidor` | `boolean` | sim |  |  | true: a requisicao chegou ao Zapp (envio aceito ou recusado por ele). false: parou antes (cadastro/validacao) e nao volta sozinho na fila. NULL: linha anterior a 20261300300000. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| zapp_mensagens_canal_check | CHECK | `CHECK (canal = ANY (ARRAY['contato'::text, 'grupo'::text]))` |  |  | sim |
| zapp_mensagens_colaborador_sem_conta_id_fkey | FOREIGN KEY | `FOREIGN KEY (colaborador_sem_conta_id) REFERENCES colaboradores_sem_conta(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| zapp_mensagens_departamento_id_fkey | FOREIGN KEY | `FOREIGN KEY (departamento_id) REFERENCES departments(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| zapp_mensagens_destino_coerente | CHECK | `CHECK (canal = 'grupo'::text AND destino ~ '^[0-9]{10,25}(-[0-9]{1,25})?@g\.us$'::text OR canal = 'contato'::text AND destino ~ '^[0-9]{8,15}$'::text OR canal = 'contato'::text AND destino ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text OR status = 'sem_destino'::text AND destino = '-'::text)` |  |  | sim |
| zapp_mensagens_grupo_id_fkey | FOREIGN KEY | `FOREIGN KEY (grupo_id) REFERENCES zapp_grupos_trabalho(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| zapp_mensagens_notificacao_id_fkey | FOREIGN KEY | `FOREIGN KEY (notificacao_id) REFERENCES notifications(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| zapp_mensagens_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| zapp_mensagens_solicitante_id_fkey | FOREIGN KEY | `FOREIGN KEY (solicitante_id) REFERENCES profiles(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| zapp_mensagens_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'enviado'::text, 'falhou'::text, 'sem_destino'::text, 'zapp_indisponivel'::text]))` |  |  | sim |
| zapp_mensagens_texto_check | CHECK | `CHECK (length(btrim(texto)) > 0 AND length(texto) <= 4096)` |  |  | sim |
| zapp_mensagens_usuario_id_fkey | FOREIGN KEY | `FOREIGN KEY (usuario_id) REFERENCES profiles(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_zapp_mensagens_grupo | btree | grupo_id | não | sim | `(grupo_id IS NOT NULL)` | `CREATE INDEX idx_zapp_mensagens_grupo ON public.zapp_mensagens USING btree (grupo_id) WHERE (grupo_id IS NOT NULL)` |
| zapp_mensagens_created_at_idx | btree | created_at | não | sim |  | `CREATE INDEX zapp_mensagens_created_at_idx ON public.zapp_mensagens USING btree (created_at DESC)` |
| zapp_mensagens_notificacao_unica | btree | notificacao_id | sim | sim | `(notificacao_id IS NOT NULL)` | `CREATE UNIQUE INDEX zapp_mensagens_notificacao_unica ON public.zapp_mensagens USING btree (notificacao_id) WHERE (notificacao_id IS NOT NULL)` |
| zapp_mensagens_pendentes_idx | btree | status | não | sim | `(status <> 'enviado'::text)` | `CREATE INDEX zapp_mensagens_pendentes_idx ON public.zapp_mensagens USING btree (status) WHERE (status <> 'enviado'::text)` |
| zapp_mensagens_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX zapp_mensagens_pkey ON public.zapp_mensagens USING btree (id)` |


## Policies (RLS)

### `mensagens zapp leitura gestao`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))` |
| WITH CHECK |  |

### `mensagens zapp leitura propria`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(usuario_id = auth.uid())` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_zapp_mensagens_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_esvaziar | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
