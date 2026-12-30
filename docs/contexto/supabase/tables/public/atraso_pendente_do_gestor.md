# public.atraso_pendente_do_gestor

> E456: dossie de cada atraso e o rito que decide a natureza da falha (ESPEC-PESO §2.3). O sistema sozinho nunca passa de atraso simples (G1).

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
| 2 | `sistema` | `text` | não |  |  |  |
| 3 | `tipo` | `text` | não |  |  |  |
| 4 | `tarefa_dono_id` | `uuid` | sim |  |  |  |
| 5 | `user_id` | `uuid` | sim |  |  |  |
| 6 | `titulo` | `text` | sim |  |  |  |
| 7 | `peso_tarefa_id` | `uuid` | sim |  |  |  |
| 8 | `peso` | `integer` | não |  |  |  |
| 9 | `valor_pontos` | `integer` | não | `0` |  |  |
| 10 | `atraso_horas_uteis` | `numeric` | não | `0` |  |  |
| 11 | `dias_uteis_atraso` | `integer` | não | `0` |  |  |
| 12 | `fator_tempo` | `numeric` | não | `0` |  |  |
| 13 | `dano` | `smallint` | não | `0` |  |  |
| 14 | `natureza` | `smallint` | não | `1` |  |  |
| 15 | `circunstancia` | `numeric` | não | `1` |  |  |
| 16 | `origem_atraso` | `text` | não | `'medido'::text` |  |  |
| 17 | `grau_proposto` | `text` | sim |  |  |  |
| 18 | `grau_decidido` | `text` | sim |  |  |  |
| 19 | `classificar_ate` | `timestamp with time zone` | não | `(now() + '2 days'::interval)` |  |  |
| 20 | `decidido_em` | `timestamp with time zone` | sim |  |  |  |
| 21 | `decidido_por` | `uuid` | sim |  |  |  |
| 22 | `motivo` | `text` | sim |  |  |  |
| 23 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| atraso_pendente_do_gestor_atraso_horas_uteis_check | CHECK | `CHECK (atraso_horas_uteis >= 0::numeric)` |  |  | sim |
| atraso_pendente_do_gestor_circunstancia_check | CHECK | `CHECK (circunstancia > 0::numeric)` |  |  | sim |
| atraso_pendente_do_gestor_dano_check | CHECK | `CHECK (dano >= 0 AND dano <= 4)` |  |  | sim |
| atraso_pendente_do_gestor_dias_uteis_atraso_check | CHECK | `CHECK (dias_uteis_atraso >= 0)` |  |  | sim |
| atraso_pendente_do_gestor_fator_tempo_check | CHECK | `CHECK (fator_tempo >= 0::numeric AND fator_tempo <= 2::numeric)` |  |  | sim |
| atraso_pendente_do_gestor_grau_decidido_check | CHECK | `CHECK (grau_decidido = ANY (ARRAY['G0'::text, 'G1'::text, 'G2a'::text, 'G2b'::text, 'G2c'::text, 'G3'::text, 'G4'::text]))` |  |  | sim |
| atraso_pendente_do_gestor_grau_proposto_check | CHECK | `CHECK (grau_proposto = ANY (ARRAY['G0'::text, 'G1'::text, 'G2a'::text, 'G2b'::text, 'G2c'::text, 'G3'::text, 'G4'::text]))` |  |  | sim |
| atraso_pendente_do_gestor_natureza_check | CHECK | `CHECK (natureza >= 0 AND natureza <= 4)` |  |  | sim |
| atraso_pendente_do_gestor_origem_atraso_check | CHECK | `CHECK (origem_atraso = ANY (ARRAY['medido'::text, 'herdado'::text, 'causa_externa'::text, 'aguardando'::text]))` |  |  | sim |
| atraso_pendente_do_gestor_peso_check | CHECK | `CHECK (peso >= 0 AND peso <= 5)` |  |  | sim |
| atraso_pendente_do_gestor_peso_tarefa_id_fkey | FOREIGN KEY | `FOREIGN KEY (peso_tarefa_id) REFERENCES pesos_tarefa(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| atraso_pendente_do_gestor_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| atraso_pendente_do_gestor_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| atraso_pendente_do_gestor_valor_pontos_check | CHECK | `CHECK (valor_pontos >= 0)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.extrato_pontos | extrato_pontos_atraso_id_fkey | atraso_id | SET NULL |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| atraso_pendente_do_gestor_idx | btree | sistema, tarefa_dono_id | sim | sim | `(tarefa_dono_id IS NOT NULL)` | `CREATE UNIQUE INDEX atraso_pendente_do_gestor_idx ON public.atraso_pendente_do_gestor USING btree (sistema, tarefa_dono_id) WHERE (tarefa_dono_id IS NOT NULL)` |
| atraso_pendente_do_gestor_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX atraso_pendente_do_gestor_pkey ON public.atraso_pendente_do_gestor USING btree (id)` |


## Policies (RLS)

### `atraso_pendente_dono_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((user_id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))` |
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
