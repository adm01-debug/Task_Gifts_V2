# Auditoria de resgate — 2026-12-29

Varredura exaustiva do repositório e de `docs/` para recuperar trabalho parcial ou
planejado de qualquer agente de IA. Regra aplicada: nada é excluído sem prova byte a
byte de que o conteúdo já está na `main` ou ficou obsoleto.

## O que foi encontrado e fechado

| Frente | Situação encontrada | O que foi feito |
| --- | --- | --- |
| Branches remotas | 11 branches sem PR, 5 delas com trabalho não incorporado | 4 tags de arquivo + 17 PRs mergeadas; 4 branches apagadas com diff vazio contra a `main` |
| PRs fechadas sem merge (`#1212`, `#1214`) | Fechadas às 13:55 por cota do revisor automático, não por decisão técnica | Provado que `#1212 = #1210` e `#1214 = #1208` (mesmo commit, `git diff` vazio); nada perdido |
| Órfãos de componente/hook/serviço | 23 arquivos sem importador em 1.641 | Todos classificados; 0 órfãos reais. Medição por import do arquivo, não por nome de símbolo |
| Edge functions sem menção | 25 functions | 0 órfãs |
| `department_missions` vazia | Motor inteiro (`advance_mission`, 8 métricas já disparadas pelo front) e tela admin prontos, mas **0 missões** — o dashboard mostrava sempre o estado vazio | 9 missões semeadas com as métricas reais |
| Modelos de notificação | 7 ativos no banco, **só 2 emitidos** | 5 ligados (ver abaixo) |
| Bitrix24 | Pauta de substituição | Já concluída: `src/` com 0 menções, edges `bitrix24-*` removidas, `external_tasks` no lugar de `bitrix_task_id` |
| Pendências `docs/pendencias/` | 25 arquivos | Todas numéricas estão concluídas |
| `docs/planos/PLANO-200` | — | Declara "nenhuma pendente" |

## Modelos de notificação ligados

O caso mais grave: os jobs de pesquisa gravavam `climate_survey_reminder` e
`engagement_survey_reminder`, que **não têm modelo** — enquanto o modelo
`survey_reminder` nunca saía. Quem editava o texto da pesquisa no admin salvava com
sucesso e o texto não chegava a ninguém.

| Modelo | Emissor |
| --- | --- |
| `survey_reminder` | jobs de clima, alinhados ao nome do modelo |
| `welcome` | `handle_new_user()` no cadastro |
| `checkin_reminder` | cron de quem não bateu ponto no dia |
| `pdi_action_due` | cron avisando o **dono do plano** (antes só aparecia na tela do admin) |
| `feedback_request` | ao abrir o pedido de feedback |

Todas idempotentes e respeitando `user_wants_in_app_notification`.

## Como isto fica garantido

`src/test/modelosNotificacaoLigados.test.ts` e `src/test/sementeMissoesDepartamento.test.ts`
quebram a CI se um modelo ativo no banco voltar a ficar sem emissor, ou se uma missão
usar uma `metric_key` que o front não dispara.

## Aberto aguardando autorização (regra 8)

Cinco PRs com `quality` verde aplicam DDL em produção e por isso não foram mergeadas
automaticamente: `#1239`, `#1238`, `#1236`, `#1210`, `#1208`.
