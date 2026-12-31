# public.pesos_tarefa

> E456: peso de 1 a 5 por tipo de tarefa (ESPEC-PESO §2.1 e §3). Vigencia por data: mudanca de regra nunca recalcula o passado.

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
| 4 | `rotulo` | `text` | não |  |  |  |
| 5 | `nota_data` | `smallint` | não | `0` |  |  |
| 6 | `nota_dinheiro` | `smallint` | não | `0` |  |  |
| 7 | `nota_cliente` | `smallint` | não | `0` |  |  |
| 8 | `nota_cascata` | `smallint` | não | `0` |  |  |
| 9 | `nota_irreversivel` | `smallint` | não | `0` |  |  |
| 10 | `conta_na_mae` | `boolean` | não | `false` |  | Tarefas que contam dentro de outra (ex.: arte-final dentro do fechamento da O.S.) nao recebem peso proprio. |
| 11 | `ajuste_resposta_rapida` | `boolean` | não | `false` |  | Primeira resposta ao cliente vale +1 de peso (diretriz do dono sobre atendimento rapido). |
| 12 | `aceita_bonus_antecipacao` | `boolean` | não | `true` |  |  |
| 13 | `pontua_por` | `text` | não | `'pessoa'::text` |  |  |
| 14 | `prazo_minutos` | `integer` | sim |  |  |  |
| 15 | `vigente_de` | `timestamp with time zone` | não | `now()` |  |  |
| 16 | `atualizado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 17 | `atualizado_por` | `uuid` | sim |  |  |  |
| 18 | `codigo` | `text` | sim |  |  | E456: codigo do gatilho no catalogo de tarefas (ex.: CH-01, FI-20). |
| 19 | `cargo` | `text` | sim |  |  | E456: cargo que responde pela tarefa (coluna Cargo da tabela inicial). |
| 20 | `dano_tipico` | `smallint` | não | `0` |  | E456: dano usual quando a tarefa atrasa (0 a 4), sugestao no dossie do atraso. |
| 21 | `causa_externa` | `text` | não | `'nao'::text` |  | E456: o sistema consegue provar causa de fora sozinho? sim, parcial ou nao. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pesos_tarefa_causa_externa_check | CHECK | `CHECK (causa_externa = ANY (ARRAY['nao'::text, 'parcial'::text, 'sim'::text]))` |  |  | sim |
| pesos_tarefa_dano_tipico_check | CHECK | `CHECK (dano_tipico >= 0 AND dano_tipico <= 5)` |  |  | sim |
| pesos_tarefa_nota_cascata_check | CHECK | `CHECK (nota_cascata >= 0 AND nota_cascata <= 2)` |  |  | sim |
| pesos_tarefa_nota_cliente_check | CHECK | `CHECK (nota_cliente >= 0 AND nota_cliente <= 2)` |  |  | sim |
| pesos_tarefa_nota_data_check | CHECK | `CHECK (nota_data >= 0 AND nota_data <= 2)` |  |  | sim |
| pesos_tarefa_nota_dinheiro_check | CHECK | `CHECK (nota_dinheiro >= 0 AND nota_dinheiro <= 2)` |  |  | sim |
| pesos_tarefa_nota_irreversivel_check | CHECK | `CHECK (nota_irreversivel >= 0 AND nota_irreversivel <= 2)` |  |  | sim |
| pesos_tarefa_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| pesos_tarefa_pontua_por_check | CHECK | `CHECK (pontua_por = ANY (ARRAY['pessoa'::text, 'time'::text]))` |  |  | sim |
| pesos_tarefa_prazo_minutos_check | CHECK | `CHECK (prazo_minutos IS NULL OR prazo_minutos > 0)` |  |  | sim |
| pesos_tarefa_sistema_tipo_vigente_de_key | UNIQUE | `UNIQUE (sistema, tipo, vigente_de)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.atraso_pendente_do_gestor | atraso_pendente_do_gestor_peso_tarefa_id_fkey | peso_tarefa_id | SET NULL |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| pesos_tarefa_codigo_uk | btree | sistema, codigo | sim | sim | `(codigo IS NOT NULL)` | `CREATE UNIQUE INDEX pesos_tarefa_codigo_uk ON public.pesos_tarefa USING btree (sistema, codigo) WHERE (codigo IS NOT NULL)` |
| pesos_tarefa_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pesos_tarefa_pkey ON public.pesos_tarefa USING btree (id)` |
| pesos_tarefa_sistema_tipo_vigente_de_key | btree | sistema, tipo, vigente_de | sim | sim |  | `CREATE UNIQUE INDEX pesos_tarefa_sistema_tipo_vigente_de_key ON public.pesos_tarefa USING btree (sistema, tipo, vigente_de)` |


## Policies (RLS)

### `pesos_tarefa_leitura`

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
| pesos_tarefa_guarda | BEFORE | INSERT OR UPDATE | ROW | enabled | public.pesos_tarefa_antes_de_gravar |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_esvaziar | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
