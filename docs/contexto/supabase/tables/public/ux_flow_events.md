# public.ux_flow_events

> Funil de fluxos (etapa 199). Nenhuma PII: so flow/phase/step/sessao/viewport. Abandono e calculado no relatorio (timeout 30 min), nunca no cliente.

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
| 2 | `flow` | `text` | não |  |  |  |
| 3 | `phase` | `text` | não |  |  |  |
| 4 | `step` | `text` | sim |  |  |  |
| 5 | `session_id` | `uuid` | não |  |  |  |
| 6 | `viewport` | `text` | não | `'d'::text` |  |  |
| 7 | `occurred_at` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `user_id` | `uuid` | não | `auth.uid()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ux_flow_events_flow_check | CHECK | `CHECK (flow = ANY (ARRAY['resgate'::text, 'ponto'::text, 'kudos'::text, 'trilha_modulo'::text, 'missao_criar'::text]))` |  |  | sim |
| ux_flow_events_phase_check | CHECK | `CHECK (phase = ANY (ARRAY['flow_start'::text, 'flow_step'::text, 'flow_done'::text, 'flow_error'::text]))` |  |  | sim |
| ux_flow_events_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| ux_flow_events_viewport_check | CHECK | `CHECK (viewport = ANY (ARRAY['m'::text, 'd'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_ux_flow_events_flow_quando | btree | flow, occurred_at | não | sim |  | `CREATE INDEX idx_ux_flow_events_flow_quando ON public.ux_flow_events USING btree (flow, occurred_at DESC)` |
| idx_ux_flow_events_sessao | btree | session_id | não | sim |  | `CREATE INDEX idx_ux_flow_events_sessao ON public.ux_flow_events USING btree (session_id)` |
| ux_flow_events_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ux_flow_events_pkey ON public.ux_flow_events USING btree (id)` |


## Policies (RLS)

### `flow_events_delete_proprio_ou_admin`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((user_id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role))` |
| WITH CHECK |  |

### `flow_events_insert_proprio`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(user_id = auth.uid())` |

### `flow_events_select_proprio_ou_admin`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((user_id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role))` |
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
