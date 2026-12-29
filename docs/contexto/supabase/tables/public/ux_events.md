# public.ux_events

> Evento de navegacao do front (page_view por rota). Escrita em lote pelo hook useRouteTelemetry; leitura na aba Navegacao de /admin/telemetria.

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
| 1 | `id` | `bigint` | não | `nextval('ux_events_id_seq'::regclass)` |  |  |
| 2 | `event` | `text` | não |  |  |  |
| 3 | `route_pattern` | `text` | não |  |  | Padrao da rota com ids normalizados para :id (/trails/abc123 vira /trails/:id). Nunca guarda query, hash nem id real. |
| 4 | `prev_pattern` | `text` | sim |  |  |  |
| 5 | `nav_type` | `text` | sim |  |  | PUSH, POP ou REPLACE, direto do useNavigationType. |
| 6 | `viewport` | `text` | não | `'m'::text` |  | m abaixo de 768 px, d a partir disso. Relatorio nunca mistura os dois. |
| 7 | `role` | `text` | sim |  |  |  |
| 8 | `release` | `text` | sim |  |  |  |
| 9 | `occurred_at` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ux_events_event_check | CHECK | `CHECK (event = ANY (ARRAY['page_view'::text, 'nav_back'::text, 'route_404'::text, 'vital'::text, 'form_start'::text, 'form_submit_ok'::text, 'form_submit_error'::text, 'form_abandon'::text]))` |  |  | sim |
| ux_events_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| ux_events_route_pattern_check | CHECK | `CHECK (char_length(route_pattern) <= 200)` |  |  | sim |
| ux_events_viewport_check | CHECK | `CHECK (viewport = ANY (ARRAY['m'::text, 'd'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_ux_events_occurred_at | btree | occurred_at | não | sim |  | `CREATE INDEX idx_ux_events_occurred_at ON public.ux_events USING btree (occurred_at DESC)` |
| idx_ux_events_rota | btree | route_pattern, occurred_at | não | sim |  | `CREATE INDEX idx_ux_events_rota ON public.ux_events USING btree (route_pattern, occurred_at DESC)` |
| ux_events_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ux_events_pkey ON public.ux_events USING btree (id)` |


## Policies (RLS)

### `Admins leem navegacao`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |

### `Admins limpam navegacao`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |

### `Usuarios logados registram navegacao`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `true` |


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
