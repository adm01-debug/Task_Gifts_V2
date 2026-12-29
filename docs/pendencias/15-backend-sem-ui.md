# Tabelas do banco sem nenhuma tela (2026-12-13)

Varredura pedida pelo dono: 243 tabelas em `public` cruzadas com quatro camadas.
Nenhuma tabela foi alterada ou apagada; o objetivo e separar **backend que funciona
sem UI** de **estrutura planejada que nunca foi ligada**.

## Metodo

1. `select tablename from pg_tables where schemaname='public'` ? 243 tabelas.
2. Referencia literal (nome entre `"..."` ou `'...'`) em `src/**` (1641 arquivos), em
   `supabase/functions/**` e em `supabase/migrations/**`.
3. Para as que so aparecem em migration: quantas funcoes de `public` citam o nome no
   corpo (`pg_proc.prosrc`) e quantos jobs de `cron.job` citam.
4. Volume real: `pg_stat_user_tables.n_live_tup`.

## Resultado

- **0 tabelas** sem referencia nas tres camadas, com excecao de `cron_job_watch_baseline`
  (ja documentada: acesso exclusivo do `service_role`, ver `20261231100000`).
- **40 tabelas** nao sao citadas no front. Dessas, **23** sao lidas por pelo menos uma funcao
  do servidor, ou seja **funcionam sem tela** (o front chama a RPC, nao a tabela).
- **17 tabelas** nao tem referencia em `src/`, nem em edge function, nem em funcao do
  banco, nem em cron. Sao as candidatas reais a estrutura orfa.

### As 17 sem nenhuma camada

| Tabela | Linhas | O que e |
| --- | --- | --- |
| `level_configs` | 20 | 20 niveis com nome, cor e premio ? **ligada nesta rodada** pela PR #835 |
| `notification_templates` | 7 | 7 modelos de notificacao (boas-vindas, feedback, level up, PDI) com `{{variaveis}}` ? **ligada em 2026-12-14** (`20261280000000` + aba "Notifica??es") |
| `custom_badges` | 0 | badges configuraveis por tema de gamificacao |
| `user_titles` | 0 | titulos conquistados pelo usuario |
| `department_rankings` | 0 | ranking por departamento (snapshot) |
| `entity_versions` | 0 | historico de versoes por entidade |
| `feedback_questions` | 0 | perguntas de feedback |
| `feedback_evaluations` | 0 | avaliacoes de feedback |
| `feedback_results` | 0 | resultados agregados de feedback |
| `geo_blocking_rules` | 0 | bloqueio por pais/regiao |
| `opinion_tags` | 0 | tags de enquetes de opiniao |
| `position_competencies` | 0 | competencias exigidas por cargo ? `positions` tem 10 cargos, `competencies` tem **0 linhas**: a tabela nasceu sem catalogo de competencia |
| `user_competency_assessments` | 0 | avaliacao de competencia por pessoa ? mesma dependencia de `competencies` |
| `user_permission_groups` | 0 | grupos de permissoes por usuario ? `permission_groups` tem 0 linhas |

### `competencies`: o catalogo vazio descoberto em 2026-12-14

Tres tabelas (`position_competencies`, `user_competency_assessments` e o vinculo de
`development_plan_actions.competency_id`) dependem de `public.competencies`, que tinha **0 linhas** e
**nenhuma tela de administracao**: `createCompetency` existia em `developmentPlanService` com o hook
`useCreateCompetency`, mas ninguem chamava. O formulario de acao do PDI nem oferecia o campo, entao
toda acao de PDI nascia sem competencia e o 1:1 lia `competency_id` sempre nulo.

**Ligado em 2026-12-14**: rota `/competencias/admin` (papel `admin`,
`src/pages/CompetenciasAdmin.tsx`) com CRUD completo (`getCompetenciesForAdmin`, `updateCompetency`,
`deleteCompetency` + hooks), e o formulario de acao do PDI (`components/admin/pdi/PlanDetailView.tsx`)
passou a ter o seletor de competencia, que mostra o nome na lista de acoes (join
`competencies(name, category)` em `getPlan`). As duas outras tabelas seguem vazias porque dependem de
decisao de negocio (nivel exigido por cargo e ciclo de avaliacao), nao de tela.

### Os dois casos com dados reais

**`action_plan_updates` (0 linhas)** — ligada nesta rodada. Os planos 5W2H tinham a tabela de
andamentos com policies de leitura e escrita desde a origem, mas nenhuma camada lia nem gravava:
o plano não guardava rastro de quem mudou o quê. Agora `actionPlansService` grava um andamento
a cada troca de situação (ação ou plano) e a página `/planos-acao` mostra o histórico com campo
para comentário livre (`ActionPlanUpdatesTimeline`). O mesmo serviço passou a recompor
`action_plans.progress_percent` a partir das ações — antes ficava em 0% mesmo com tudo concluído.

**`level_configs` (20 linhas)** ? era o unico com conteudo util e sem leitura. Os nomes
(Iniciante?Lendario) e as cores agora aparecem no modal de subir de nivel e na gaveta do
celular (PR #835). **O `xp_required` da tabela continua sem uso**: o servidor
(`economy_credit`) calcula `level = floor(xp/1000)+1`. A escala da tabela (0, 100, 300,
600, 1000, 1500...) e dez vezes mais rapida que a do servidor ? ninguem decidiu qual vale.

**`notification_templates` (7 linhas)** ? **LIGADA em 2026-12-14.** Era o segundo caso com dado real e
nenhum leitor. O que entrou:

- `20261280000000_templates_de_notificacao_editaveis.sql`: a tabela so tinha policy de SELECT
  (`is_active = true`, TO public) e **nenhuma de escrita** ? o admin via os modelos e nao conseguia
  gravar. Agora admin le tudo (inclusive desativado) e escreve; `anon` perdeu o acesso.
- `src/services/notificationTemplatesService.ts`: lista, atualiza e resolve o texto com
  `{{variavel}}` (`aplicarVariaveis`), devolvendo `null` quando nao ha modelo ativo ? o chamador
  usa o texto do codigo, entao ligar o modelo nunca remove notificacao.
- `src/services/notificationsService.ts:109-160`: `notifyAchievement` usa `achievement_unlocked` e
  `notifyLevelUp` usa `level_up`, com o texto antigo como fallback.
- `src/components/admin/NotificationTemplatesAdmin.tsx` (aba "Notifica??es" em `/admin?tab=notificacoes`):
  busca, ativa/desativa, edita assunto e corpo, pre-visualiza com valores de exemplo, mostra quais
  chaves o codigo realmente emite e permite **enviar uma notificacao de teste para si**.
- `src/test/notificationTemplatesLigados.test.ts`: 7 casos (variavel desconhecida preservada, numero
 aceito, fallback por chave ausente, fallback por banco fora do ar, emissao com e sem modelo). As chaves que o codigo emite hoje (o resto continua sem emissor, por isso o painel marca cada modelo):

Sobre a divergencia antiga: o modelo `achievement_unlocked` casa com o `type` `achievement` gravado em
`notifications`; essa correspondencia agora esta explicita em `CHAVES_EMITIDAS`
(`notificationTemplatesService.ts`) e aparece na tela.

| Template | `type` que o codigo realmente grava em `notifications` |
| --- | --- |
| `achievement_unlocked` | `achievement` (`src/services/notificationsService.ts:111`) |
| `level_up` | `level_up` (igual) |
| `checkin_reminder` | nao existe emissor |
| `pdi_action_due` | nao existe emissor |
| `welcome` | nao existe emissor de notificacao |
| `feedback_request` | existe formulario, sem emissao de notificacao |
| `survey_reminder` | existe preferencia, sem emissao |

Ligar isso muda o texto que o usuario recebe e exige uma tela de administracao dos modelos.
A tela ja existe (`NotificationTemplatesAdmin.tsx`, com `CHAVES_EMITIDAS` e `textoDoModelo`).

**Verificado em 2026-12-29 e corrigido.** O diagnostico acima estava incompleto: nao bastava
emitir as notificacoes. Nenhum gatilho ligava `public.notifications` a `push_outbox`, entao
mesmo os dois templates que tinham emissor (`achievement_unlocked`, `level_up`) chegavam so
como aviso dentro do app, nunca ao aparelho. A infraestrutura inteira ja existia
(`enqueue_push`, `push-outbox-dispatcher`, `user_wants_push_notification`) e ninguem a chamava.

A migration `20261229120000_ponte_notificacao_push.sql` (PR #1236) criou
`trg_notifications_enfileira_push`: toda notificacao cujo `type` nao seja tratado pela rotina
de origem passa a enfileirar o push. `tipo_ja_enfileira_push()` lista os sete tipos que ja
enfileiravam (`achievement`, `achievement_unlocked`, `level_up`, `auction`,
`engagement_survey_reminder`, `climate_survey_reminder`, `campaign_team_award`) para nao
duplicar. Os quatro templates orfaos (`welcome`, `pdi_action_due`, `survey_reminder`,
`checkin_reminder`) passam a chegar no aparelho assim que a rotina que grava a notificacao
existir. Verificado em Postgres descartavel com 9 cenarios e guardado por
`src/test/ponteNotificacaoPush.test.ts`.

### Por que Bitrix24 nao e integracao perdida

`bitrix24_tokens`, `bitrix24_sync_mappings` e `bitrix24_webhook_logs` nasceram de um schema
planejado e **nunca houve integracao**: nao existe edge function `bitrix*`, nao existe tela
de integracao e as unicas mencoes a "bitrix" em `src/` sao exemplos em `runbooks.ts`,
`WebhookSubscriptionNew.tsx`, `charts.ts` e um comentario em `positionsService.ts`.
Nenhuma credencial foi gravada (0 linhas).

**Removidas em 2026-12-21 (RB-190).** A migration `20261300700000` apagou as tres tabelas (0 linhas), as colunas `bitrix_task_id`/`bitrix_metadata` de `task_scores` e o trecho de `cleanup_old_security_logs` que limpava `bitrix24_webhook_logs`. No codigo sairam `createBitrixTaskScore`/`getBitrixTaskScore` (`positionsService.ts`), os 5 tipos `Bitrix*` (`charts.ts`) e as 3 tabelas de `integrations/supabase/types.ts`. Nenhum dado foi perdido: 0 linhas. A tarefa externa pontuada agora e do kit `promo-tarefas` (`external_tasks`).

## Veredito das tabelas sem tela (2026-12-29)

A lista acima cruzou 243 tabelas de `public` com as quatro camadas (servico, hook, tela,
edge function). As treze candidatas a orfa tinham **0 linhas** em producao. Cada uma foi
reaberta em 2026-12-29 para decidir entre ligar e considerar obsoleta. O criterio: **so entra
tela se a funcionalidade nao tiver equivalente funcionando**. Criar uma segunda versao do
mesmo recurso seria regressao, nao implementacao.

### Ja ligadas (o cruzamento anterior nao viu o importador)

| tabela | onde e usada |
| --- | --- |
| `department_rankings` | 3 referencias em `src/` |
| `custom_badges` | 3 referencias em `src/` |
| `user_titles` | 3 referencias em `src/` |
| `opinion_tags` | 4 referencias em `src/` |

### Modelo abandonado: o equivalente ja funciona

| tabela | por que nao vira tela |
| --- | --- |
| `feedback_questions`, `feedback_evaluations`, `feedback_results` | Nasceram na migration `20251225225354` como um modelo de feedback 360 por tabela. O feedback em producao usa `feedback_cycles.questions` (JSONB) + `feedback_requests` + `feedback_responses`: `feedbackService.ts` (494 linhas), `useFeedback360.ts` e a pagina `/feedback` (`Feedback.tsx`, rota em `App.tsx`). As tres tem **0 linhas** contra 1 ciclo e 8 pedidos no modelo vivo. Ligar criaria dois sistemas de feedback concorrentes. |
| `user_permission_groups`, `permission_groups` | O RBAC em producao e `user_roles` + `has_role()`, com `PermissionsAdmin.tsx` e `UserRolesTab.tsx`. `permission_groups` tem **0 linhas**. |
| `entity_versions` | O historico de alteracao em producao e `audit_logs`, lido por `AdminChangeHistory.tsx` e `AuditLogs.tsx`. |
| `geo_blocking_rules` | Bloqueio por IP ja e feito por `verify-ip` (edge function) e `IpAccessGuard.tsx`; a tabela tem 0 linhas e nenhuma policy de leitura escrita. |

### Funcoes de diagnostico

`db_health_check()`, `detect_long_running_queries(int)` e `search_all(text, int)` confirmadas
sem chamador e com `EXECUTE` **so** para `service_role` (medido com `has_function_privilege` em
2026-12-29): o navegador autenticado nao consegue chama-las. `search_all` nao substitui
`GlobalSearch.tsx`, que usa Fuse local sobre trilhas, missoes, perfis, departamentos, loja e
menu — trocar por busca no servidor perderia categorias. `exec_sql` e ferramenta de
administracao e continua exclusiva de `service_role`.

Conclusao: nenhuma das treze tabelas orfas recebeu tela porque o recurso que prometem ja existe
em outro lugar do sistema. Ficam registradas como modelo antigo, sem dado a migrar.

## O que ficou de fora

Tabelas com funcao servidora e sem tela direta continuam funcionando normalmente:
`bingo_board_tasks` (24 linhas), `board_tiles` (15), `board_moves` (3),
`challenge_templates` (10), `climate_benchmarks` (20), `nr1_factor_mappings` (22),
`engagement_question_assignments` (24), `tournament_matches` (3), `sequence_steps` (20),
`engagement_answers` (8 funcoes), `boss_battle_rewards`, `department_war_results`,
`lightning_quiz_answers`, `card_set_claims`, `climate_question_answers`, `external_tasks`,
`opinion_supports` e `engagement_action_playbooks`. Logs internos (`api_request_logs`, `push_outbox_health_snapshots`,
`rate_limit_logs`) nao precisam de tela; o painel que os consome
usa RPC ou view.

## Funções recuperadas sem chamador (2026-12-13)

`20261228130000_recupera_funcoes_e_views_ausentes.sql` trouxe para o versionamento funções que
existiam no banco mas não em `supabase/migrations`. Cinco delas continuam sem nenhuma camada que
as chame — conferido em `src/`, `supabase/functions/`, `cron.job` e `pg_trigger`:

| função | situação |
| --- | --- |
| `db_health_check()` | diagnóstico do banco (tamanho, conexões, bloat, cron, índices); nenhuma tela e nenhum cron |
| `detect_long_running_queries(threshold)` | idem, para consultas lentas |
| `search_all(q, limit)` | busca global no servidor; o front usa Fuse local (`GlobalSearch.tsx:17`), que é instantâneo e sem round-trip |
| `increment_user_xp_coins(user, xp, coin)` | substituída por `add_xp`/`add_coins`, que o código chama |
| `exec_sql(query)` | ferramenta de administração; `EXECUTE` só para `service_role` |

As cinco têm `EXECUTE` para `service_role` e **nenhum** para `authenticated` (medido com
`has_function_privilege`), ou seja nenhuma delas é alcançável pelo navegador. Não foram
apagadas: são preservação do trabalho anterior e helpers de diagnóstico. A única que pode valer
a pena ligar é `search_all`, quando o catálogo passar do que cabe em memória — hoje exigiria
grant novo para `authenticated` além da troca do Fuse.

## Mapa das 22 edge functions por camada que chama (2026-12-13)

Levantado no commit da `main` em 2026-12-13, cruzando cada pasta de `supabase/functions/`
com `src/` (qualquer referencia fora de `types.ts`/`edgeAvailability.ts`), com
`cron.job` e com `supabase/migrations/`. O `webhook-ping` e a ponte autenticada
(`supabase/functions/webhook-ping/index.ts:9-12`) que delega ao `webhook-dispatcher`, entao
"sem chamada de front" nao significa orfao.

| funcao | chamador | observacao |
| --- | --- | --- |
| `admin-alerts` | front | `useAdminAlerts.ts` |
| `ai-coach` | front | `useAICoach.ts` |
| `ai-course-builder` | front | criador de curso com IA |
| `burn-rate-monitor` | **cron** | job `*/15`; painel le RPC, nao a funcao |
| `churn-prediction` | front | componente de risco de churn |
| `competency-alerts` | front | dashboard do gestor |
| `detect-new-device` | front | `useDeviceDetection.ts:95` |
| `dispatch-critical-alert` | **cron/trigger** | `20261224120000_dispatch_critical_alert_config.sql` |
| `error-budget-monitor` | **cron** | job `*/15` |
| `generate-quiz-questions` | front | `AIQuestionGenerator.tsx:57` |
| `passkey-auth` | front | `Auth.tsx:360` |
| `push-device-revoked` | front | `pushSubscriptionService.ts:393` |
| `push-outbox-dispatcher` | **cron + front** | job `*/5`; `pushOutbox.ts` |
| `push-public-key` | front | registro de push |
| `reward-approval-review` | front | `purchaseGovernanceService.ts:84` |
| `security-weekly-digest` | **cron** | semanal |
| `send-campaign-push` | front | `salesCampaignsService.ts:142` |
| `trail-recommendations` | front | `TrailRecommendations.tsx:57` |
| `verify-ip` | front | `IpAccessGuard.tsx` / `ipAccess.ts` |
| `webhook-dispatcher` | **indireto** | so `webhook-ping` (`webhook-ping/index.ts:69`), que e `verifyServiceRole` |
| `webhook-health-monitor` | **cron** | job `*/15` |
| `webhook-ping` | front | reenvio em `WebhooksAdmin` / `WebhookSubscriptionDetail` |

Resultado: **nenhuma das 22 esta orfa**. As 5 sem referencia no front (`burn-rate-monitor`,
`error-budget-monitor`, `push-outbox-dispatcher`, `security-weekly-digest`,
`webhook-health-monitor`) + `dispatch-critical-alert` sao jobs de servidor; o `webhook-dispatcher`
e alcancado pelo `webhook-ping`. A contagem de 22 bate com `docs/estado/05-edge-functions.md:38`
e com a lista ACTIVE do projeto.

## Reverificacao de 2026-12-29 — o que sobrou de verdade

Varredura das 10 tabelas da lista contra `src/`. **Quatro que estavam como "vazias" ja tem camada
completa** — a linha "0 linhas" era dado, nao ausencia de funcionalidade:

| Tabela | Camada que existe hoje | Veredito |
| --- | --- | --- |
| `custom_badges` | `gamificationAppearanceService.ts:109-157` (listar, editar, criar, excluir) + tela de gestao + `badgesETitulos.test.ts` | ligada |
| `user_titles` | `gamificationAppearanceService.ts:181-219` (meus titulos, conceder, remover) + `MyTitlesCard` no perfil + mesma suite | ligada |
| `department_rankings` | **nao precisa de tela**: a leitura correta e `get_department_rankings`, que calcula o XP real por equipe a partir de `economy_grants` (`missionsService.ts:304-316`); a tabela de snapshot nunca e lida de proposito | superada por decisao |
| `opinion_tags` | `opinionsService.ts:190-234` + `OpinionTreatmentDialog` (etiquetar manifestacao para achar padrao) | ligada |

O que **continua pendente e nao e tela, e decisao de produto**: `entity_versions`, `feedback_questions`,
`feedback_evaluations`, `feedback_results`, `geo_blocking_rules`, `position_competencies`,
`user_competency_assessments`, `permission_groups`, `user_permission_groups`. Cada uma delas precisa que o
dono defina a regra antes de qualquer codigo: qual ciclo de avaliacao, quem avalia quem, por qual cargo, qual
politica de bloqueio geografico e quais grupos de permissao existem. Construir a tela sem essa definicao
produziria interface que ninguem usa — e o oposto de entregar funcionalidade.

`position_competencies` e `user_competency_assessments` tem uma dependencia dura adicional: `competencies`
tem **0 linhas**, ou seja, o catalogo de competencias nunca foi cadastrado. A tela de administracao
(`CompetenciasAdmin.tsx`) ja existe e e o caminho para popular esse catalogo; com ele preenchido, as duas
tabelas de cargo passam a ter o que exibir.
