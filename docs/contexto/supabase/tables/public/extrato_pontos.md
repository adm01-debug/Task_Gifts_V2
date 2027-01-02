# public.extrato_pontos

> E456: extrato de pontos so de acrescimo. Correcao e lancamento novo com estorna_id; nada e apagado nem alterado.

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
| 2 | `user_id` | `uuid` | não |  |  |  |
| 3 | `tipo` | `text` | não |  |  |  |
| 4 | `pontos` | `integer` | não |  |  |  |
| 5 | `estorna_id` | `uuid` | sim |  |  |  |
| 6 | `atraso_id` | `uuid` | sim |  |  |  |
| 7 | `pontos_brutos` | `integer` | sim |  |  |  |
| 8 | `pontos_cortados_pelo_teto` | `integer` | não | `0` |  |  |
| 9 | `vale_de_verdade` | `boolean` | não | `false` |  | false = simulacao (nao abate saldo). So vira true quando a fase de perdas da especificacao for liberada. |
| 10 | `explicacao` | `text` | não |  |  |  |
| 11 | `conta_aberta` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 12 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| extrato_pontos_atraso_id_fkey | FOREIGN KEY | `FOREIGN KEY (atraso_id) REFERENCES atraso_pendente_do_gestor(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| extrato_pontos_estorna_id_fkey | FOREIGN KEY | `FOREIGN KEY (estorna_id) REFERENCES extrato_pontos(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| extrato_pontos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| extrato_pontos_pontos_cortados_pelo_teto_check | CHECK | `CHECK (pontos_cortados_pelo_teto >= 0)` |  |  | sim |
| extrato_pontos_user_id_fkey | FOREIGN KEY | `FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.extrato_pontos | extrato_pontos_estorna_id_fkey | estorna_id | SET NULL |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| extrato_pontos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX extrato_pontos_pkey ON public.extrato_pontos USING btree (id)` |
| extrato_pontos_um_estorno_por_origem | btree | estorna_id | sim | sim | `(estorna_id IS NOT NULL)` | `CREATE UNIQUE INDEX extrato_pontos_um_estorno_por_origem ON public.extrato_pontos USING btree (estorna_id) WHERE (estorna_id IS NOT NULL)` |
| extrato_pontos_user_idx | btree | user_id, criado_em | não | sim |  | `CREATE INDEX extrato_pontos_user_idx ON public.extrato_pontos USING btree (user_id, criado_em DESC)` |


## Policies (RLS)

### `extrato_pontos_do_dono`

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
| extrato_pontos_sem_update | BEFORE | DELETE OR UPDATE | ROW | enabled | public.extrato_pontos_imutavel |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_esvaziar | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
