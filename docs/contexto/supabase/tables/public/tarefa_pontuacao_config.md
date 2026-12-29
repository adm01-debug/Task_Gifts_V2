# public.tarefa_pontuacao_config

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
| 1 | `id` | `boolean` | não | `true` |  |  |
| 2 | `xp_padrao` | `integer` | não | `50` |  |  |
| 3 | `coins_padrao` | `integer` | não | `25` |  |  |
| 4 | `xp_por_hora_util_atraso` | `integer` | não | `10` |  | XP perdido por HORA UTIL de atraso, medido pelo sistema dono (`atraso_horas_uteis` do evento). |
| 5 | `bonus_antecipacao_percent` | `integer` | não | `10` |  | Bonus de XP (por cento do xp_reward) quando a entrega vem antes do prazo. |
| 6 | `percentual_xp_em_atraso` | `integer` | não | `100` |  | Quanto do xp_padrao a conclusao atrasada ainda paga (por cento). Antes era 100 cravado no codigo. |
| 7 | `percentual_moedas_em_atraso` | `integer` | não | `50` |  | Quanto do coins_padrao a conclusao atrasada ainda paga (por cento). Antes era 50 (metade) cravado no codigo. |
| 8 | `atualizado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `atualizado_por` | `uuid` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| tarefa_pontuacao_config_bonus_antecipacao_percent_check | CHECK | `CHECK (bonus_antecipacao_percent >= 0 AND bonus_antecipacao_percent <= 100)` |  |  | sim |
| tarefa_pontuacao_config_coins_padrao_check | CHECK | `CHECK (coins_padrao >= 0 AND coins_padrao <= 10000)` |  |  | sim |
| tarefa_pontuacao_config_id_check | CHECK | `CHECK (id)` |  |  | sim |
| tarefa_pontuacao_config_percentual_moedas_em_atraso_check | CHECK | `CHECK (percentual_moedas_em_atraso >= 0 AND percentual_moedas_em_atraso <= 100)` |  |  | sim |
| tarefa_pontuacao_config_percentual_xp_em_atraso_check | CHECK | `CHECK (percentual_xp_em_atraso >= 0 AND percentual_xp_em_atraso <= 100)` |  |  | sim |
| tarefa_pontuacao_config_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| tarefa_pontuacao_config_xp_padrao_check | CHECK | `CHECK (xp_padrao >= 0 AND xp_padrao <= 10000)` |  |  | sim |
| tarefa_pontuacao_config_xp_por_hora_util_atraso_check | CHECK | `CHECK (xp_por_hora_util_atraso >= 0 AND xp_por_hora_util_atraso <= 10000)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| tarefa_pontuacao_config_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX tarefa_pontuacao_config_pkey ON public.tarefa_pontuacao_config USING btree (id)` |


## Policies (RLS)

### `tarefa_pontuacao_config_leitura`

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
| authenticated | DELETE, INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
