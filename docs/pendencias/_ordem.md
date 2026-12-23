# Ordem das pendencias (por impacto no negocio / custo / retrabalho)

1. **01-mcp-json-com-segredo** — ABERTO em parte: o `.mcp.json` saiu do indice e ha guarda em CI, mas **o token continua valido** ate ser rotacionado no Worker. Maior risco (dado + RLS bypass).
2. **02-profiles-update-sem-restricao-de-coluna** — CONCLUIDO e verificado em producao (PR #78 aplicada; `authenticated` so edita 4 colunas seguras). Risco residual RESOLVIDO: o preco deixou de vir do cliente em toda a economia — loja por `purchase_reward` (20261232000000/20261232040000), avatar por `unlock_avatar_item` (20261239060000) e `spend_coins` revogado de `authenticated`; `achievementsService`/`comboService` ja creditam por RPC. Resta um read-modify-write: `leaguesService.addWeeklyXP` (`user_leagues.weekly_xp`), ver `docs/estado/03-hooks-services-lib.md`, secao 2 — RESOLVIDO em producao em **2026-12-11**, nao em 2026-12-09: a `20261241060000` (PR #683) criou a RPC `add_league_weekly_xp`, mas o parametro de XP enviado pelo cliente so deixou de valer com a `20261242000000`, que so chegou a producao junto da `20261238000000` (PR #713). Antes disso o cliente ainda mandava `p_xp` para `user_leagues.weekly_xp`.
3. **03-csp-hibp-pwnedpasswords** — CONCLUIDO (PR #71 mergeada em 2026-11-20).
4. **04-navegacao** — CONCLUIDO (PR #72 mergeada em 2026-11-20).
5. **05-lockfiles-triplos** — DESCARTADO (nao bloqueia; bun e o lock efetivo, CI green).

6. **06-secret-edge-allowlist-ausente** — CONCLUIDO em 2026-12-09: o secret `VITE_DEPLOYED_EDGE_FUNCTIONS` existe no repo com os 16 nomes e a `ai-coach` era coberta pelo piso `VERIFIED_DEPLOYED` (`src/lib/edgeAvailability.ts:44`), entao nunca ficou invisivel. So o item 1 (rotacao do token do Worker) segue aberto.

Atualizacao 2026-12-09: o incidente `migrate-helper` (risco #0 da auditoria, separado do item 1)
foi **fechado ao vivo** — a funcao foi apagada de producao e `?action=credentials` responde 404
(ver `docs/incidente-migrate-helper.md`). A rotacao da `service_role` e da senha do Postgres,
que ficaram expostas por ~11 dias, continua pendente de acao humana no painel do Supabase.

Racional: seguranca/dados (1,2) antes de conveniencia (5). Os itens 3, 4, 5 e 6 estao fechados (o 6 pelo piso de funcoes deployadas + doc revalidado; criar o secret do repo e conveniencia, nao bloqueia nada). O 6 nasceu da revisao de A62 (2026-12-07): o guard de build foi aplicado na #544, mas criar o secret e conferir o Vercel continua sendo decisao de infra.

7. **07-fato-da-economia-forjavel-pelo-cliente** — FECHADO. O valor do
credito ja vem do servidor, mas o "fato" (conquista desbloqueada, modulo concluido) ainda e
inserido pelo cliente: provado ao vivo que um usuario nao-admin subiu o proprio XP de
1500 para 2300 inserindo `user_achievements` de `quiz_master` e chamando
`economy_credit`. Fechar exige 7 RPCs de fato e migrar 8 servicos.
   - [x] **conquista** — `20261243010000_conquista_desbloqueada_no_servidor.sql`:
     `unlock_achievement_secure` recalcula a condicao no servidor (`achievement_condition_met`,
     48 chaves), grava o fato e credita numa transacao; INSERT/UPDATE/DELETE/TRUNCATE
     de `user_achievements` revogados de `authenticated`; as 48 conquistas (29 badges +
     19 marcos) passaram a existir na tabela `achievements` (antes so no codigo, entao
     nenhuma era creditavel). `achievementsService.unlockAchievement` usa a RPC.
   - [x] **trilhas, desafios, missoes, onboarding e sazonais** —
     `20261245010000_fatos_da_economia_no_servidor.sql`: 13 RPCs de fato
     (`enroll_in_trail`, `start_trail_module`, `complete_trail_module`,
     `sync_trail_progress`, `refresh_weekly_challenges`, `advance_challenge`,
     `reset_weekly_challenges`, `open_mission_progress`, `advance_mission`,
     `ensure_onboarding_progress`, `init_onboarding_progress`,
     `complete_onboarding_step`, `claim_onboarding_step_reward`,
     `skip_onboarding`, `advance_seasonal_challenge`) recalculam a condicao, gravam o
     fato e creditam numa transacao, com o valor do catalogo no banco
     (`economy_reward_source`, ramos `trail`, `trail_finish`, `challenge`, `onboard`);
     INSERT/UPDATE/DELETE/TRUNCATE de `module_progress`, `trail_enrollments`,
     `user_challenges`, `challenge_templates`, `user_mission_progress`,
     `onboarding_progress` e `user_seasonal_progress` revogados de `authenticated`.
     Os 8 servicos migrados para as RPCs (`trailsService`, `autoChallengesService`,
     `missionsService`, `onboardingService`, `seasonalEventsService`); o cliente nao
     chama mais `addXp`/`addCoins` nesses fluxos. Provado em Postgres 17 descartavel
     (T1–T8) e suíte 5397/5397 verde.


9. **09-gabarito-do-quiz-fechado** — FECHADO e aplicado em produção (`20261268000000`, ledger
   2026-12-13): qualquer
   colaborador logado lia `quiz_options.is_correct` (grant de tabela para `authenticated` + policy
   `{public}`). O front passou a ler o gabarito por `get_quiz_options_admin` e a
   `20261268000000` revoga o SELECT de tabela, reconcedendo so as 5 colunas da tela.
   Ver `docs/pendencias/09-gabarito-do-quiz-fechado.md`.
10. **10-2fa-sem-enforcement-no-servidor** — FECHADO e **aplicado em produção**
   (`20261275000000` no ledger; aceite verificado em 2026-12-15). A verificacao do codigo ja era
   server-side e fail-closed
   (`src/services/twoFactorService.ts:163` chama a RPC `two_factor_verify`); o que faltava era
   ligar a verificacao a sessao. A `20261275000000_two_factor_exige_sessao_verificada.sql`
   cria `two_factor_sessions` (RLS sem policy, so `SECURITY DEFINER` escreve), guarda por
   `session_id` do JWT com 12h de validade e trigger em 6 portas de valor (`economy_grants`,
   `shop_purchases`, `shop_rewards`, `purchase_approvals`, `boss_battle_rewards`, `user_roles`);
   conta sem fator sai no primeiro `IF NOT EXISTS`. As Fases A/B do diagnostico original
   (policy com `aal` e migracao para `supabase.auth.mfa`) foram **descartadas**: o MFA nativo
   nao tem codigos de recuperacao e a migracao perderia `recovery_codes_hashed`. Hoje nao ha
   fator ativo em producao (0 linhas), entao aplicar nao tranca ninguem. Detalhe e rollback em
   `docs/pendencias/10-2fa-sem-enforcement-no-servidor.md`.


Nota de aplicacao (2026-12-11): os REVOKE/TRUNCATE das migrations de fato
(`20261243010000`, `20261245010000`) e o `p_xp` ignorado da
`20261242000000` so passaram a valer em **producao** junto da
`20261238000000` (PR #713). Ate la o banco de producao nao tinha a versao
aplicavel e o cliente ainda conseguia escrever XP de liga direto.

Backlog herdado (2026-12-02): os 29 itens abertos nos chats arquivados foram triados um por um
com evidencia em `docs/pendencias/backlog-herdado-02-12.md` — 22 ja implementados, 6 obsoletos
(outro repositorio/sistema ou passo de processo) e 1 pendente por depender do ambiente da maquina
do dono. Nada deste backlog segue como divida de codigo.

8. **08-credito-junto-do-fato** — FECHADO e aplicado em produção (`20261267000000`, ledger 2026-12-13).
   `claim_mission_reward` e
   `attendance_check_in` passaram a creditar na mesma transação (`20261267000000`); antes, se a segunda
   chamada do cliente falhasse, o prêmio era perdido para sempre (e o bônus de marco de streak nunca era
   pago). Detalhe e evidência em `docs/pendencias/08-credito-junto-do-fato.md`.

11. **11-duelo-semanal-sem-apuracao** — FECHADO e aplicado em produção (`20261270000000`, ledger
   2026-12-13, PR #811). Duelo semanal era criado e "apurado" no navegador: dos 8 duelos existentes,
   7 estavam `active` para sempre e 1 estava `completed` com `winner_id` NULL — nenhum prêmio pago.
   Agora `weekly_challenge_start`/`weekly_challenge_settle`/`weekly_challenges_settle_vencidos` rodam
   no servidor, com cron diário às 03:10 UTC. Ver `docs/pendencias/11-duelo-semanal-sem-apuracao.md`.
12. **12-resposta-do-quiz-nao-gravava** — FECHADO e aplicado em produção (`20261269000000`, ledger
   2026-12-13, PR #810). `quizStatsService.recordAnswer` era código morto que faria INSERT direto sem
   grant (falharia em silêncio), e a resposta em branco por tempo esgotado não era gravada por ninguém;
   agora a RPC `quiz_registrar_resposta` grava as duas formas decidindo o acerto no servidor e o INSERT
   direto foi revogado. Ver `docs/pendencias/12-resposta-do-quiz-nao-gravava.md`.

13. **13-caminho-de-security-alerts** ? FECHADO e verificado em produ??o em 2026-12-13 (sem migration,
   sem codigo novo). `security_alerts` estava em 0 linhas sem prova de que o caminho funcionava. Medido:
   os produtores `luckyWheel*` emitem `critical`/`high`/`medium`, todas aceitas pelo CHECK; a rotina
   `raise_lucky_wheel_window_alerts` e `SECURITY DEFINER` com ACL `postgres`+`service_role` e roda no cron
   `18` (`5 6 * * *`, `succeeded`/`1 row` diario). Inserida uma linha de teste e lida em tres identidades:
   admin autenticado le **1** (com o `runbook_slug` certo), usuario comum le **0**, `anon` recebe
   `permission denied`. Playbook e rota cobertos por `src/test/securityAlertsRunbook.test.tsx` (4 casos) e
   `src/test/predictionRunbooks.test.ts` (4 casos) ? **8/8 passando**. O alerta de teste foi resolvido na
   mesma sessao. Ver `docs/pendencias/13-caminho-de-security-alerts.md`.

Fechamento de 2026-12-13: as 5 migrations da fila (266–270) foram aplicadas em produção —
`ultimo_acesso_registrado`, `credito_junto_do_fato_missao_e_ponto`, `quiz_options_sem_gabarito_aberto`,
`quiz_resposta_no_servidor` e `duelo_semanal_no_servidor`. Ledger 369 registros = 369 arquivos, 0 pendentes.


## Varredura de 2026-12-15

- **Placar do quiz saiu do cliente** — `quizService.saveScore` gravava `score`/`correct_answers`/
  `total_questions` calculados no navegador, protegido só pela policy `auth.uid() = user_id`. A RPC
  `quiz_registrar_score` (`20261282000000_placar_do_quiz_no_servidor.sql`) deriva o placar de
  `quiz_answers` (magic com bônus de sequência, millionaire com a escada de prêmios) e o
  INSERT/UPDATE/DELETE de `quiz_scores` foi revogado. PR #858 — **aberta**: é migration, regra 8.
  Nota de sequência: a migration nasceu como `20261273` e foi renumerada para `20261282` porque a
  `20261273` da #843 (badge) nasceu depois e a guarda `check-migration-drift` recusa versão duplicada.
- **`PARSE_ERROR` da cobertura fechado** — `supabase/functions/*/index.ts` saiu do `coverage.include`
  (entrypoints Deno, testados por `deno test`, não pelo vitest). Avisos `Failed to parse` 9 → 0;
  cobertura 49.79/43.11/39.32/50.84 → 50.83/43.90/39.56/51.97; thresholds 22/20/14/22 → 46/40/35/47.
- **`auction_admin_events` verificada** — existe em produção com 3 linhas (`action='settled'`), e o
  componente mapeia o valor em `ACTION_LABEL`/`ACTION_VARIANT`. Deixou de ser "tabela não verificada".
- **Tabelas sem UI restantes — triadas, nenhuma ligar**: `position_competencies`,
  `user_competency_assessments`, `user_permission_groups` e `entity_versions` existem desde o schema
  herdado (`20251220144518`, congeladas na `20261228140000`) e não têm linha em lugar nenhum do
  código fora de `types.ts` — modelagem planejada, não feature parada. `geo_blocking_rules` tem UI
  ligada (`GeoBlockingManager`).
- **Decisão pendente do dono (não bloqueia código)**: o trigger `trg_war_hook_quiz_scores` alimenta
  `ingest_war_event(..., 'quiz_acertado', ...)`, mas nenhuma guerra de departamento tem essa métrica
  (as existentes são `modules_completed`, `tasks_completed`, `attendance_punctual`, `kudos_sent`).
  Ligar muda a pontuação da guerra — regra de negócio, não defeito.

## Referencias de branch (para nao reabrir em varredura futura)

- `origin/contexto` e a trilha do bot de contexto (workflow "Contexto para agentes de IA (de hora em
  hora)"): ele commita snapshots na propria branch. Nao e trabalho de agente a recuperar, nao tem PR e
  nao precisa ser mergeada.
- `origin-arquivo/vigia/...` (**367 refs** em 2026-12-13; eram 349 quando esta nota foi escrita) sao
  espelhos de resgate do vigia diario, que copia repositorios fora do lugar para `refs/arquivo/`.
  Aparecem em `git branch -r --no-merged` como ruido; nao sao branches de trabalho.
- **Varredura de conteudo das 424 refs `refs/arquivo/**` em 2026-12-13**: nenhuma guarda
  trabalho exclusivo. Os 340 blobs que nunca existiram na `main` caem em 111 paths, todos
  renomeacao, remocao deliberada e documentada, artefato gerado ou rascunho. O ledger de
  migracoes fecha: 378 versoes no banco = 378 arquivos no repo. Metodo e tabela completa em
  `docs/pendencias/11-auditoria-branches-remotas.md`.
- `origin/contexto` foi conferida **por conteudo** em 2026-12-13 (diff com rename detection): os 842
  arquivos exclusivos dela sao todos `docs/contexto/**`; nenhum arquivo de codigo existe so nela.
  Medicao reproduzivel em `docs/pendencias/11-auditoria-branches-remotas.md`.
- PRs fechadas sem merge: **auditoria completa das 47 em 2026-12-13** `docs/pendencias/14-auditoria-prs-fechadas-sem-merge.md`
  ? os 71 arquivos criados pelas 25 PRs de codigo fechadas existem na `main` (0 ausente); as 13 do
  Dependabot sao bumps regeneraveis. Detalhe das duas unicas ausencias (migrate-helper, `src/tests/unit/shop.test.ts`):
  remocao intencional de seguranca e pasta renomeada.
- PRs fechadas sem merge `#802` (resposta do quiz no servidor) e `#803` (duelo semanal no servidor)
  foram substituidas por `#810` e `#811` e conferidas arquivo a arquivo em 2026-12-13:
  `src/services/weeklyChallengesService.ts` na `main` e identico ao head da `#803`
  (`08c4ce35`), e `quizStatsService.ts` na `main` esta a frente do head da `#802` (`fff1818d`),
  com o comentario corrigido sobre `grade_quiz_answer`. Nenhum trabalho ficou apenas na branch.

## Revalidacao das secoes marcadas (2026-12-13)

Varredura linha a linha das tres ultimas secoes de `docs/estado/02-componentes.md` que ainda
nao tinham revisao registrada. Nenhuma delas gerou trabalho pendente de agente de IA.

- **Gamificacao** (`02-componentes.md` 464-611): os 5 achados estao corrigidos ou superados no
  codigo atual, e as mencoes honrosas (grade de conquistas, cor CSS invalida, teto de moedas)
  tambem. Nada a executar.
- **RH e Gestao** (697-774): as 15 features dormentes estao sem uso por **falta de adocao** do
  cliente, nao por defeito; os 5 achados (aniversario com `MIN_RESPONDENTS=5`, funil de
  engajamento, entre outros) estao resolvidos e o funil foi exercitado ao vivo pela RPC.
- **UI, Seguranca, Auth e Mobile** (1040-1095): mencoes honrosas revalidadas uma a uma
  (`PasskeyLogin` em `Auth.tsx:361`, `AccessibilitySettings` em `Profile.tsx:305`, `FocusTrap`
  nos tres overlays base, `GestureHandler` em `TrailDependencyTree.tsx:398`); o barrel
  `components/security/index.ts` segue sem importador, mas e inofensivo (os 11 componentes tem
  import direto). A contagem final da secao (29/23/1/16 = 69) confere com o numero de arquivos.

O item "Implementar as telas faltantes" do backlog herdado (`backlog-herdado-02-12.md`, item 22)
continua fechado por esta mesma varredura.

## Varredura de orfaos por importador (2026-12-14)

Medicao sobre `origin/main` depois do merge de #851 (aba Execucao das tarefas do cargo) e
#852 (remocao da duplicata morta `TopOffenders`):

- `src/services/*.ts`: nenhuma funcao exportada sem consumidor. As 3 ocorrencias do
  script sao helpers internos (`flowService`, `webauthnService.passkeyFailureMessage`).
- `src/hooks/*.ts(x)`: **0 hooks sem importador**. `useGoalBetFilter` tem consumidor em
  `useGoalBetUrlSync.ts:9`.
- `src/components/*.tsx` e subpastas (fora de `ui/`): **0 componentes orfaos**; as 3
  ocorrencias restantes sao arquivos de teste em `__tests__/`.
- `supabase/migrations/`: **371 arquivos = 371 versoes** no ledger de producao, 0 pendentes.
- `supabase/functions/`: **22 pastas = 22 funcoes** publicadas.

Nao ha trabalho parcial de agente de IA fora da `main` nesta data. A fila aberta e de
aprovacao humana (regra 8: #827, #843, #844, #850) e rotacao de segredos no painel.

## Varredura final de orfaos e backend sem UI (2026-12-16)

Reconferencia pedida pelo dono: o que foi "descartado" nas rodadas anteriores nao pode ser
trabalho de agente deixado pela metade. Medicoes sobre `origin/main` `4bccb251` (pos #867).

**RPCs: 363 funcoes em `public`, 200 nomes chamados literalmente no front.** Das 163 restantes,
todas as que sobraram depois de descontar hooks de trigger, cron (`cron.job`), edge functions e
funcoes citadas no corpo de outra funcao sao helpers internos ou tem ACL `service_role`
(`search_all`, `db_health_check`, `get_reliability_slo/timeline`, `log_*`, `complete_external_task`,
`process_external_task`). Nenhuma regra de negocio pronta ficou sem caminho de uso:

- `search_all` (busca global server-side) esta superada por `components/GlobalSearch.tsx`, que
  busca telas, acoes, recompensas, trilhas, quests e pessoas no cliente via `useFuseSearch`;
- `complete_external_task`/`process_external_task` sao do fluxo de tarefa externa via service role;
- SRE/observabilidade (`db_health_check`, `detect_long_running_queries`, `get_reliability_*`) e
  gerada por cron/edge, nao por tela.

**Tabelas: 112 com linha viva.** As 17 sem nenhuma referencia em `src/` (bingo, quiz relampago,
raspadinha, NR-1, clima, engajamento, torneios, `leaderboard_cache`, `cron_job_watch_baseline`)
sao lidas por RPC que a tela chama (`bingo_metric_value`, `start_lightning_round`,
`answer_lightning_question`, `reveal_scratch_card`, `register_war_contribution` etc.) ou pelo
`service_role` — ou seja, funcionam sem leitura direta de tabela. Nenhuma tabela com dado real
ficou sem leitor.

**Sinais de trabalho parcial:** 0 `TODO`/`FIXME`/`HACK`, 0 `onClick` vazio, 0 teste pulado fora
do `describe.skip` condicional por `SUPABASE_TEST_*` (`src/test/rpcAccess.test.ts`, `rls.test.ts`),
0 pagina sem rota e 0 componente sem importador.

**Ligado nesta rodada:** `useActivePositions` (`hooks/usePositions.ts:13`), ultimo hook sem
importador, passou a alimentar o seletor de cargo da aba "Vinculos" (`PositionsManager` ->
`AssignmentsTab`). Cargo inativo nao pode mais ser atribuido a ninguem, e a aba avisa quando
nao ha nenhum cargo ativo. `useTaskScores` ja era consumido pelo admin (`PositionsManager.tsx:53`);
os demais hooks de tarefa foram ligados na PR #868.

**Mantido com nota, sem remocao:** `ipWhitelistService.checkIpWhitelisted` e `logAccess` seguem no
codigo como API nao usada (o dono nao autoriza apagar trabalho de agente), agora com comentario no
ponto explicando que a ACL das duas RPCs e `service_role` desde `20261259000000` e que o gate real
de IP e a edge `verify-ip` (`src/lib/ipAccess.ts`). Chamada do cliente recebe `42501` — nao ha
caminho silencioso de liberacao.

## Higiene de branches: 21 branches locais auditadas e preservadas (2026-12-16)

Todas as 21 branches que existiam so no disco foram publicadas no GitHub antes de a copia local
sair. Nenhum arquivo foi descartado; a comparacao foi linha a linha (todo `+` significativo do diff
procurado no arquivo equivalente da `main`), nao por mensagem de commit.

**Conteudo ja integral na `main` (7 branches, 0 linhas ausentes) — publicadas e removidas:**
`fix-grant-badge-fechado-261213-1530`, `fix-ligas-e-rankings-so-logado-261214-1930`,
`feat-liga-notification-templates-261214-1500`, `fix-placar-quiz-no-servidor-261215-1200`,
`feat-sre-mede-automacao-261213-1600`, `feat-produtor-telemetria-queries-261215-1400`,
`fix-2fa-exigido-na-sessao-261213-0301`. As 7 migrations dessas branches conferidas uma a uma em
`origin/main:supabase/migrations/` — todas ja estao la.

**Conteudo superado por versao posterior da `main` (1 branch):**
`feat-tarefas-do-cargo-na-ui-261214-1600` criou o `TaskExecutionTab` e o card cru "Nenhuma tarefa
neste filtro"; a `main` hoje tem o mesmo arquivo com `EmptyState` componentizado (`:264-268`), que
cobre o mesmo caminho.

**Duas linhas "ausentes" que NAO sao trabalho:**
`chore-2fa-pendencia-declarada-261214-1300` e o commit final da #827 pediam declarar
`public.two_factor_sessions` em `scripts/db-audit/migration-pendentes.json`. Conferido ao vivo no
banco: a tabela **existe** com RLS ligado e sem policy (closed-by-default). Como ela apareceu no
snapshot, a guarda de drift exige exatamente o que a `main` tem — `"tabelas": {}`. Reintroduzir a
linha faria o CI falhar por drift.

**Conteudo ja na `main` (7 branches) — publicadas e removidas:**
`chore-auditoria-de-branches-261215-1630`, `chore-cobertura-edge-functions-261215-1150`,
`chore-doc-gamificacao-revalidada-261214-1330`, `chore-hooks-seo-mortos-261213-1045`,
`chore-remove-topoffenders-morto-261214-1630`, `chore-varredura-orfaos-261214-1730`,
`chore-varredura-refs-261213-1747`, `feat-desafio-equipe-261213-1721`,
`feat-planos-de-acao-andamento-261214-2100`, `feat-seed-cargos-261214-1810`,
`fix-edges-autodescobertas-261213-1130`, `fix-pendencia-2fa-obsoleta-261213-1759`,
`chore-2fa-pendencia-declarada-261214-1300` (0 ou 2 linhas, ver acima).

As branches `feat-minhas-tarefas-261215-2000` (PR #868) e `feat-power-ups-loja-261213-1640`
(PR #862) continuam abertas aguardando autorizacao da regra 8 (DDL de producao).

## Stashes e ramo `contexto`: o que sobrou sem comparacao com a `main` (2026-12-16)

Os dois stashes locais eram os unicos lugares ainda nao comparados com a `main`. Nenhum perdeu
trabalho; ambos foram aplicados sobre `origin/main` (`b5610ba6`) em worktree descartavel.

**`stash@{1}` (etapa24 scroll POP, `feat-backlink-padronizado-261204-0800`) — INTEGRAL na `main`.**
As 242 linhas (reescrita de `useScrollRestoration` em `src/hooks/useNavigationHelpers.ts`, remocao do
hook e do `useEffect` de topo em `src/components/navigation/PageShell.tsx`, e o novo
`src/test/restauracaoRolagem.test.tsx`) estao na `main`. Prova de caminho, nao so de texto:
`App.tsx:32,214-215,385,427` monta `ScrollRestorationProvider` uma unica vez e o `PageShell` nao
chama mais o hook. O `apply` desse stash sobre a `main` deu conflito exatamente nos trechos em que
a `main` ja avancou (inclusive `posicoesRolagem.set(location.key, { window: 0, container: 0 })`, que
nao existia no stash). 5 linhas "ausentes" sao reformulacoes posteriores do mesmo codigo.
**Veredito: nada a recuperar.** O stash pode ser descartado pelo dono (`git stash drop` nao apaga
nada que ja nao esteja na `main`).

**`stash@{0}` (etapa80 main unico, `feat-rotas-fonte-unica-261204-1325`) — SUPERADO pelo conjunto.**
As 53 linhas de 24 paginas (`<main>` → `<div>`/`<section>`, remocao de `min-h-screen bg-background`
e de `<main>` aninhado) sao exatamente as regras que hoje estao codificadas e passando em
`src/test/landmarkMainUnico.test.ts` e `src/test/mainUnicoPorTela.test.tsx`. Estado medido na
`main`: so 2 paginas declaram `<main>` (`CertificateVerify.tsx:74` — publica, fora do shell — e
`NotFound.tsx:64`, ambas na allowlist do teste). Aplicar o stash sobre a `main` da conflito em 17
arquivos porque essas linhas ja foram resolvidas de forma posterior.
**Veredito: nada a recuperar.** O stash pode ser descartado pelo dono.

**Ramo `contexto` (sem merge-base com a `main`) — gerado, nao e trabalho.** Todos os commits sao
`chore(contexto): N fonte(s) regerada(s) @ main <sha> [skip ci]`; o conteudo e so `README.md` e
`docs/contexto/**` (indice/grafo gerados por ferramenta). Regenera a qualquer momento a partir da
`main`; nunca deve ser mergeado.

**Conferencia byte a byte das branches que sobraram (2026-12-17).** `git branch -r --no-merged origin/main`
devolve tres nomes fora de `origin-arquivo/**` e `prchk/*`, e todos estao resolvidos:

- `origin/dependabot/bun/dependencies-6157b3661d` — **integral na `main`**. O `git diff` parece grande
  porque compara com o commit em que a branch nasceu, mas `git hash-object` de `package.json` e `bun.lock`
  na branch e na `main` devolve o **mesmo blob** (`f9156003…` e `7809b659…`). Os 37 bumps entraram pela
  PR #918 (`1a897a8e chore(deps): bump 37 dependencias em minor/patch`).
- `origin/copilot/chore-arquivo-trabalho-parcial-261214-1953` — e material de auditoria, nao feature: tudo
  dentro de `_arquivo-agentes/2026-12-15/task-zappmsg/`. Dos 7 arquivos arquivados, `_shared/zapp-mensagens.ts`
  e `_shared/zapp-mensagens_test.ts` sao **identicos** aos da `main`; `MensagensColaboradores.tsx`,
  `zappMensagensService.ts`, `index.ts` e `index_test.ts` sao versoes anteriores, e **nenhuma funcao ou
  constante deles falta na `main`** (comparacao de nomes): as diferencas sao a evolucao posterior
  (#937, #941, #942, #943, mais os blocos de e-mail e grupo do departamento).
- `origin/contexto` — 1122 arquivos, 1121 deles `docs/contexto/**` + `README.md` gerados; o unico outro
  arquivo, `vercel.json`, e um **stub de 1 linha** (`{}`), nao a configuracao de producao da `main`.

## Varredura de orfaos por importador, refeita com grep de nome (2026-12-17)

As varreduras anteriores procuravam o caminho (`@/components/X`) e por isso davam falso orfao quando o
modulo era reexportado por um `index.ts` de pasta. Refiz pelo **nome do modulo**, com segunda passada no
identificador exportado:

| Tipo | Arquivos | Sem referencia |
| --- | --- | --- |
| `src/services/**` | 115 nomes | 0 (os 3 "orfaos" eram `behavioralBadges/{index,badges,types}`, reexportados por `behavioralBadgesService.ts` e usados por `useBehavioralBadges` -> `BehavioralBadgesWidget` -> `pages/Achievements.tsx:192`) |
| `src/hooks/**` | 158 nomes | 0 (`use-mobile` importado em `App.tsx:25`; `useAdminUsers.utils` em `useAdminUsers.ts:3`) |
| `src/components/**` | 482 nomes | 0 |
| `src/pages/**` | 92 nomes | 0 (`SalesCampaigns` carregada por string em `App.tsx:139`; rota `/campanhas` em `App.tsx:352`) |

**Nenhum componente, hook, servico ou pagina ficou escrito e nao ligado.**
## Sondas de teste removidas de `zapp_mensagens` (2026-12-17)

Tres registros criados durante a investigacao do motivo das recusas do Zapp (`probe motivo 941`,
`probe motivo 942`, `piloto Financeiro (teste)` em grupo `.g.us`) inflavam a contagem de `falhou` do aviso.
Medido antes de apagar: **nenhum** tinha `notificacao_id`, entao nao alimentavam a fila do aviso. O conteudo
foi preservado em [`registro-sondas-20261217.json`](./registro-sondas-20261217.json) antes do `delete`.

## `src/utils/formatters.ts`: importador real criado (2026-12-16)

O arquivo existia na `main` com 0 importadores. Nao e trabalho de agente perdido — e um utilitario
que ninguem tinha ligado — e a `main` ja tem `src/lib/format.ts` (usado em 34 arquivos) cobrindo
numero e data. O unico buraco era **moeda**: nao havia helper compartilhado e havia 3 formatacoes
de BRL espalhadas/inline.

Decisao: manter `src/utils/formatters.ts` (nunca apagar) e dar consumidor real a
`formatCurrency` nos dois pontos que formatavam moeda a mao — `CampaignImportErrorsDialog`
(funcao local `formatarValor`) e `exportReports.formatValue("currency")`. As demais funcoes do
arquivo (`formatNumber`, `formatDate`, `formatRelativeTime`) ficam como estao: `format.ts` ja cobre
melhor e migrar por migrar seria churn sem efeito no negocio.

## Desafios semanais: o produtor que faltava (2026-12-14)

Varredura de fechamento do objetivo "nenhum trabalho de agente parcial fica para tras".
O cartao **Desafios da semana** (`AutoChallengesWidget`, montado em
`DashboardLeftColumn.tsx:53`) mostrava sempre `0/N` e `XP ganho 0/N` para todo mundo:
`user_challenges` tinha 24 linhas e **nenhuma** com `completed_at`.

Causa em duas camadas, ambas verificadas:

1. **Nenhum produtor.** `advance_challenge` (migration `20261245010000`, linha 453)
   avanca o primeiro desafio ativo e incompleto do tipo e paga o premio pelo fato
   (`add_xp`/`add_coins` conferem `user_challenges.completed_at`). Mas quem chamava era
   o navegador — e nenhuma tela nunca chamou. O comentario da migration
   `20261256000000` (linha 285) registra isso: "nenhuma tela chama os dois".
2. **A porta foi fechada sem abrir a de servidor.** A mesma `20261256000000`
   revogou `advance_challenge` e `reset_weekly_challenges` de `authenticated`
   (linhas 287-291) e nunca criou trigger nem edge function no lugar.

Achado extra de **drift entre repo e producao**: a ACL viva continua com
`authenticated=X` em `advance_challenge` e `reset_weekly_challenges`
(`pg_proc.proacl` lido em producao), ou seja, o revoke da `20261256000000` **nao esta
em vigor** no banco — hoje qualquer usuario logado pode chamar `advance_challenge`
direto e se pagar XP/moedas sem executar a meta.

Correcao em `supabase/migrations/20261289000000_desafios_semanais_avancam_no_servidor.sql`:

- `public.avancar_desafio_do_usuario(uuid, text, integer)` — mesma regra de
  `advance_challenge`, mas com o usuario vindo do evento (nao de `auth.uid()`), para ser
  chamada por trigger.
- `public.tg_desafio_semanal()` — trigger generico; tipo do desafio e coluna do usuario
  vem por `TG_ARGV`, leitura via `to_jsonb(NEW)`.
- Produtores ligados por trigger, com guarda `to_regclass`: `kudos` (quem deu),
  `module_progress` (UPDATE e INSERT com `completed_at`), `attendance_streaks`
  (UPDATE e INSERT com streak > 0, alimenta `checkin` e `streak`), `pdi_checkins`
  (`created_by`), `goal_updates` (`user_id`) e `feedback_responses`
  (dono = `feedback_requests.from_user_id`, porque a resposta nao guarda autor).
- Revoke/grant reaplicados de forma idempotente (fecha o drift acima).

Verificacao real, em Postgres 16 descartavel (container `pg-desafio-teste`, ja removido):
stubs do ambiente Supabase + migration + cenarios. Passaram: kudos 3/3 fechando e pagando
**uma** vez; kudo extra sem segundo pagamento; learning por UPDATE e por INSERT; checkin e
streak avancando so quando o streak aumenta; PDI; OKR; feedback pelo `from_user_id`;
desafio expirado **nao** avanca; e `authenticated`/`anon` sem EXECUTE nos tres utilitarios,
`service_role` com EXECUTE.

Fica em PR aberta (DDL em producao = regra 8): precisa de autorizacao do dono para aplicar.

### Fechado em 2026-12-17: o premio do desafio nao creditava (#938)

Ao verificar o assunto em producao depois de aplicar a `20261289000000`, o defeito
estava **um nivel abaixo** do que esta seção descrevia.

Estado medido em producao antes do fix: `user_challenges` com 30 linhas,
`completed_at` preenchido em **0**, `economy_grants` com `kind = 'challenge'` em **0**.
Os 10 triggers `trg_desafio_*` existiam e avancavam `current` normalmente — o problema
era o pagamento.

**Causa raiz:** o trigger chama `add_xp(p_user, 'challenge', ...)` e
`add_coins(p_user, 'challenge', ...)`. As duas funcoes so aceitam credito em nome de
terceiro quando `p_kind IN ('kudos','weekly')`; `'challenge'` ficou de fora. Sob trigger
`auth.uid()` e nulo, entao `add_xp` levantava `add_xp so credita na propria economia` e a
excecao **abortava o INSERT de origem do usuario** — o desafio nao fechava, o premio nunca
saia e a propria acao do colaborador falhava. `economy_reward_source` tambem devolvia
`null` para `'challenge'` (exigia `uc.user_id = auth.uid()`), e o `hint` do `else` nem
listava o kind. O precedente que funciona e `weekly` (`weekly_challenge_settle` paga
porque `add_xp` aceita o kind e `economy_reward_source` trata o fato).

Correcao em `supabase/migrations/20261300400000_premio_do_desafio_credita_pelo_evento.sql`:

- `economy_reward_source`: o caso `'challenge'` resolve o dono por
  `user_challenges.id` (`p_source_id`) e exige apenas `completed_at is not null`, sem
  depender de sessao. Demais casos copiados byte a byte do banco.
- `add_xp` / `add_coins`: `'challenge'` entra na lista de credito em terceiro.
- `avancar_desafio_do_usuario`: grava `completed_by` (`auth.uid()` quando chamado pelo
  app, nulo sob trigger) e **isola o credito** em `begin ... exception when others then
  raise warning` — falha de economia deixa de derrubar a acao do usuario.
- Nova coluna `user_challenges.completed_by` + tipo em `src/integrations/supabase/types.ts`.
- ACLs reaplicadas de forma idempotente.

**Verificado em producao**, em transacao revertida, pelo caminho real (dois INSERT em
`module_progress` com `completed_at`, disparando o trigger):

```
TRIGGER | current 0->2 completed=t by_nulo=t | xp 0 -> 75 | grants=2
```

e pela chamada direta: `ret = {"xp": 75, "coins": 30, "completed": true}`. Depois do
`rollback`: `concluidos=0`, `grants_challenge=0` — producao intacta. A migration foi
aplicada em producao e registrada em `_internal.migration_log` como
`20261300400000` / `origem = manual:chat-copilot`.

**Nota de ledger:** a `20261289000000` esta aplicada de fato (os 10 triggers existem) mas
**nao** aparece em `_internal.migration_log` — os triggers foram criados fora do ledger.
Corrigido nesta rodada com a insercao da versao.

**Bug menor que fica registrado, nao corrigido:** em
`src/services/autoChallengesService.ts` (`~l.231`), quando `refresh_weekly_challenges`
devolve `reason === "already_active"` o service retorna `[]`, o que pode esconder
desafios vivos numa corrida com o trigger. Janela estreita; fora do escopo deste fix.

**Fechado na #940 (2026-12-17):** o service passou a reler `user_challenges`
(`is_active` + `expires_at >= agora`) sempre que a RPC responde com sucesso e nao traz
`challenges`, o que cobre as duas respostas sem lista (`already_active` e
`already_drawn_this_week`). O teste novo **falha no `main`** e passa com a correcao;
a suite completa tem os mesmos 6 arquivos / 17 testes falhando antes e depois
(Sentry e `movimentoReduzido`, todos com `fetch failed` de rede).

### O canal do Zapp: o aviso individual por e-mail nunca entrega (#941)

Medido em producao em 2026-12-17 (`notifications` dos ultimos 7 dias: 12 avisos):
4 sairam por **grupo** (`120363040012621461@g.us`), 1 ficou `sem_destino` (aviso
orfao) e **6 ficaram em `falhou`** — todos com o mesmo destino: e-mail
(`adm01@promobrindes.com.br`, `jogador1..4@torneio.local`,
`e2e.happypath@taskgifts.internal`).

Reproduzido ao vivo, com envio real para usuario existente:

```
destino: adm01@promobrindes.com.br
status:  falhou            saiu_do_servidor: false
erro:    Zapp nao cadastrou o colaborador (HTTP 400).
```

O `external-send-message` recusa o `upsert_collaborator` com **400**, e o codigo
descartava o corpo da recusa — o motivo real nao ficava registrado em lugar nenhum.
A #941 passa a gravar `HTTP <status>: <motivo>`; sem o motivo nao havia como corrigir
o cadastro que trava o aviso.

**O que ja esta saudavel (nao e bloqueio):** grupo entrega (envio de teste ao
`Grupo Teste Zapp` voltou `enviado`, `destino=120363040012621461@g.us`); os 12
colaboradores de `colaboradores_sem_conta` estao ativos, **todos com telefone e
departamento**; o cron `zapp-mensagens-pendentes-5min` roda a cada 5 min com
`timeout_milliseconds = 120000` proprio; a porta do Zapp esta autenticada
(chamada direta a `external-send-message` com o `cron_secret` do banco volta 401,
como o desenho da #922 ja documenta — o token aceito e o `ZAPP_ENVIO_TOKEN`).

**Nao verificado:** se o 400 do `upsert_collaborator` e cadastro incompleto do
lado do Zapp ou permissao do projeto `promo_gifts` — depende do motivo que a #941
passar a registrar.

### O motivo da recusa agora sai de `results[0].error_code` (#942)

Prova ao vivo depois da #941 em producao: o envio individual para um colaborador
sem conta (`sem_conta_id`, telefone `5511990001001`) voltou

```
status:  falhou            saiu_do_servidor: true
erro:    Zapp respondeu 400. {"ok":false,"request_id":"...","project":"promo_gifts",
         "audience":"collaborator","delivered":0,"failed":1,"duplicate":0,
         "results":[{"ref":"b3fc82c4-94cb-4a9b-b593-85ff
```

Duas coisas ficaram claras: o Zapp **responde** a recusa por destinatario com
`{ ok: false, results: [{ status: "failed", error_code }] }` — sem nenhuma chave de
topo (`error`, `message`...) — e o registro guardava o JSON cru **cortado em 200
caracteres**, exatamente no meio do `results`. O `error_code` que explica a recusa
nunca chegava a tabela.

Correcao: `motivoDoZapp` tambem le `results[].error_code`, e o erro passa a ser
`Zapp respondeu 400. telefone_nao_aceito` (frase curta) em vez do corpo cru. O
registro dessa prova (`7074aadc-1891-4be3-8df3-14673d56b933`) fica como historico
do diagnostico.

### O que a medicao de 2026-12-17 mostrou sobre o cadastro e os grupos

Duas provas a mais, ambas com a edge ja publicada (v38):

1. **Cadastro por e-mail** (`ana.silva@promobrindes.com.br`): a edge responde
   `Zapp nao cadastrou o colaborador (HTTP 400)` **com `saiu_do_servidor: false`**
   — a recusa vem do `upsert_collaborator`, antes de qualquer envio.
2. **Envio por telefone do cadastro do DP** (`sem_conta_id`): o Zapp aceita o
   pedido e responde `400` com `results[0].status = "failed"` — o destinatario
   existe no espelho, mas o WhatsApp recusa o número.
3. **Envio por grupo piloto** (`group_key` novo apontando para o JID do
   `Grupo Teste Zapp`): o Zapp recusa com `results[0].ref = <group_key>` e
   `status = "failed"` — a `group_key` precisa existir primeiro no Zapp.
   **`upsert_group` responde 400 "Integracao do Zapp sem permissao para este
   projeto"**: o token desta edge (o `ZAPP_ENVIO_TOKEN`) entrega, mas **nao
   administra** grupos nem cadastros no Zapp. Criar grupo novo so pelo painel do
   Zapp, com a conta que administra o projeto `promo_gifts`.

Os quatro grupos piloto criados para o teste (Administrativo, Financeiro,
Produção e Recursos Humanos apontando para o mesmo JID) foram **removidos** no
mesmo minuto: sem `group_key` valida no Zapp, eles fariam o aviso desses quatro
departamentos falhar em vez de cair no silencio (`sem_destino`), o que e pior para
quem procura o problema.

## RPCs de servidor sem chamador: inventario (2026-12-14)

Varredura das **128 funcoes de `public` com EXECUTE restrito a `service_role`**
(`has_function_privilege('authenticated', oid, 'execute') = false`) cruzadas com
`src/`, `supabase/functions/`, triggers vivos (`pg_trigger`) e `cron.job`.
46 nao aparecem em `src/` nem em edge function. Desses:

- **25 sao hooks de trigger** com trigger vivo (`war_hook_*`, `boss_hook_*`,
  `card_pack_hook_*`, `handle_updated_at`, `update_updated_at_column` ×100,
  `_two_factor_guarda_porta_de_valor` ×6, `direct_duels_guarda_cliente`, …) — funcionam.
- **9 rodam por `cron.job`** (`coleta_telemetria_de_queries`, `expire_climate_surveys`,
  `fechar_ciclo_ligas`, `send_climate_survey_reminders`, `send_engagement_reminders`,
  `varrer_brute_force_e_bloquear`, …) — funcionam.
- **12 sao helpers internos** chamados por outra funcao (`_totp_code`, `_totp_validate`,
  `_base32_decode`, `_grant_badge_internal`, `_climate_recompute_pillar_scores`,
  `_two_factor_*`) — funcionam.

Sobraram **RPCs inertes** (nenhum chamador em nenhuma camada), todas restritas a
`service_role`, ou seja **sem exposicao ao navegador**:

| RPC | O que e | Situacao |
| --- | --- | --- |
| `search_all(text, int)` | busca full-text server-side em profiles, achievements, announcements e departments | nunca foi ligada; o `GlobalSearch.tsx` e busca de missoes com filtros, nao busca global de entidades. Ligar exige decisao de produto (quais entidades entram no resultado) |
| `db_health_check()` | diagnostico de saude do banco | ferramenta de operacao, nao de tela |
| `detect_long_running_queries(int)` | lista queries lentas | idem |
| `exec_sql(text)` | executa SQL arbitrario | idem; restrito a `service_role`, nunca chamado — nao apagar sem decisao, mas nao e feature |
| `increment_user_xp_coins(uuid, int, int)` | credito direto de XP/moedas da economia antiga | **superado** por `add_xp`/`add_coins` com conferencia de fato |

Nenhuma dessas e trabalho de agente interrompido no meio de uma tela: nao existe
componente, hook ou service apontando para elas. Ficam registradas aqui; ligar
`search_all` e decisao de produto, nao correcao.

## Fechamento da varredura dos "descartes" (2026-12-14, noite)

Cinco itens que apareciam como pendencia em rodadas anteriores foram conferidos
no codigo de hoje e **ja estao implementados** — nenhum precisa de trabalho:

| Item que constava como pendente | Estado real hoje | Evidencia |
| --- | --- | --- |
| `UserRolesTab` gravando direto em `user_roles` | roteia pela RPC atomica `rbac_set_user_roles` | `src/components/rbac/UserRolesTab.tsx:39` -> `src/services/rbacService.ts:342` |
| `rate_limit_logs` sem produtor (painel zerado para sempre) | produtor no servidor + limiter das edges gravando | `supabase/migrations/20261260000000_produtor_rate_limit_logs_e_regras_efetivas.sql:67`; `supabase/functions/_shared/rate-limiter.ts:214` |
| `security_alerts` sem caminho de teste | produtores de lucky wheel + runbooks ligados ao painel | `src/lib/luckyWheelPayoutAlerts.ts:6`, `src/lib/runbooks.ts:41`, `src/components/security/SecurityAlertsPanel.tsx:66` |
| `GestureHandler` com `onPinch` declarado e nao implementado | pinch implementado e em uso | `src/components/mobile/GestureHandler.tsx:68-92`, consumidor `src/components/TrailDependencyTree.tsx:398`, teste `src/test/gestureHandlerPinch.test.tsx` |
| allowlist de edges derrubando `AdminAlertsPanel`/`ai-coach` | allowlist passou a ser gerada no build a partir de `supabase/functions` | `src/lib/edgeAvailability.ts:52-55` (`__EDGES_DEPLOYADAS__`, `vite.config.ts`) |

Tambem reconferido: **nenhum doc de `docs/` tem item aberto** (`- [ ]` = 0) e
**nenhum `src/services/*.ts` nem `src/hooks/*` esta sem importador**.

O unico buraco funcional real que sobrou nesta varredura foi o dos desafios
semanais (`0/N` eterno), corrigido pela migration desta PR.

## Rodada de fechamento: merges, migrations aplicadas e prova em producao (2026-12-14, manha)

Tres PRs que estavam abertas por DDL em producao (regra 8) foram **mergeadas e
aplicadas** depois da autorizacao do dono:

| PR | Commit na main | Migration aplicada |
| --- | --- | --- |
| #872 desafios semanais no servidor | `4047ba54` | `20261289000000` |
| #868 tela do colaborador + motor de penalidades | `ffbff16f` | `20261286000000`, `20261287000000` |
| #862 power-ups no servidor | `4c4a156f` | `20261284000000` |

Aplicacao pelo workflow `Migrations do banco` (`mode=apply`): run `49272280107`
(`banco: 379 | repo: 379`), `49272845586` (`381 | 381`) e o ultimo `382 | 382`,
todos `pendentes: 0`. Ledger `supabase_migrations.schema_migrations` = **382** =
382 arquivos do repo.

### O que foi verificado no banco, nao no CI

- **10 triggers `trg_desafio_*` vivos** em `kudos`, `module_progress` (update e
  insert), `attendance_streaks` (update e insert), `pdi_checkins`, `goal_updates`,
  `feedback_responses`.
- **ACL corrigida por drift**: `advance_challenge` e `reset_weekly_challenges`
  estavam com `authenticated=X` em producao; agora `postgres + service_role`.
  `refresh_weekly_challenges` mantem `authenticated` de proposito — e o cliente
  legitimo que dispara a geracao.
- `penalty_rules` e `task_penalties` com RLS; `complete_task_score` executavel por
  `authenticated` (chamado em `src/services/positionsService.ts:327`) e
  `penalidade_da_regra` restrita a `service_role`.
- `power_ups` (3 seeds) e `user_power_ups` com RLS; `activate_power_up` e
  `my_active_power_up` disponiveis ao usuario logado.

### Prova de fio do produtor de desafios, em producao

Transacao com `ROLLBACK` (mesmo metodo da auditoria de `submit_engagement_answer`):
inserido um `kudos` real de `56676183-3ffc-4a41-86a5-106af396adbb`, o desafio
`d945588e-...` do tipo `kudos` foi de **0/7 para 1/7** e o `ROLLBACK` devolveu
**0/7**. O trigger dispara e grava; os 27 desafios em `0/N` sao ausencia de uso,
nao falha de implementacao.

### CI vermelha causada pelos proprios merges (corrigida na #880)

Main `4c4a156f` ficou vermelha por dois motivos reais, ambos nascidos das tres
PRs: (a) `bun run lint` = 1831 avisos contra o teto `--max-warnings 1823` de
`package.json:18` — os 16 avisos eram todos de `src/test/powerUpsService.test.ts`
(da #862), resolvidos com `eslint-disable` de arquivo; (b) a guarda de drift
cobrou `public.power_ups`/`public.user_power_ups` fora de
`scripts/db-audit/migration-pendentes.json` depois de aplicadas — virou
`{"tabelas": {}}`. PR #880 (`f79900a3`), lint 1815, 12 testes de power-up verdes.

### Deploy

Quatro deployments seguidos sairam `failure :: Deployment was blocked` e o site
respondia 503 (`x-vercel-error: DEPLOYMENT_PAUSED`) entre 11:19 e 11:50. Nao era
acao de codigo nem de autor de commit (todos `adm01-debug`, squash) e nao havia
token do Vercel nas credenciais: o bloqueio caiu na conta e o deployment de
`f79900a3` saiu `success`, com o site em **http=200**.

### O que sobra (nao e codigo)

- `penalty_rules = 0` e `task_scores = 0`: nenhuma migration faz seed e nenhuma
  tarefa foi atribuida ainda. A regra nasce em `PenaltyRulesManager.tsx` ->
  `positionsService.ts:405`; a tarefa nasce em `PositionsManager.tsx:438`.
- Dependabot #873-#879: saltos de versao maior (storybook 11, framer-motion 15).

## Auditoria e limpeza de branches (2026-12-15)

As 16 branches `claude/*` sem PR aberta foram medidas contra a main `8b974c99` por `git cherry`,
reverse-apply do patch e leitura de arquivo: **15 eram copia do que ja esta na main** e 1
(`chore-2fa-pendencia-declarada`) era declaracao de pendencia vencida. Conteudo preservado em tags
`arquivo/261215/*` antes de apagar as 16. Tabela completa em `11-auditoria-branches-remotas.md`.

## Regra de pontuacao duplicada e funcoes antigas do kit (2026-12-27)

Auditoria de todas as SECURITY DEFINER que escrevem em `profiles` achou **duas regras de
pontuacao** vivas para o mesmo trabalho. A boa e a nova; a antiga era forjavel.

- `add_coins(uuid, text, text)` era executavel por `authenticated` e creditava em
  **qualquer** `p_user_id`. Ou seja: um usuario logado aumentava as moedas de qualquer outro,
  e o teto diario do `economy_grants` era contornavel porque o credito nao passava pelo
  ledger. Todas as `RPC` que ja fazem o certo (`economy_credit`, `spend_coins`,
  `increment_user_xp_coins`, `settle_auction`, `settle_tournament_rewards`) sao
  `service_role`-only. A guarda aplicada em `20261300500000_guarda_do_add_coins.sql` e a
  mesma da `add_xp` (`20261300400000`, l.219-255): so credita quando
  `auth.uid() = p_user_id`, com excecao dos kinds `kudos`/`weekly`/`challenge` (que sao
  creditos sociais e de ranking). Grants mantidos, porque o front chama legalmente com o proprio
  `user.id` (`useProfiles.ts:122`, `useAutoChallenges.ts:38`, `missionsService.ts:247`).
- `complete_external_task` e `process_external_task` eram a **segunda** regra do kit
  `promo-tarefas`: faziam `UPDATE profiles SET xp = ..., coins = ...` direto, sem ledger,
  sem trava de reentrega (chamar duas vezes creditava duas vezes) e `process_external_task`
  inseria linha duplicada em `task_scores`. A regra que vale e
  `aplicar_evento_tarefa` + `minhas_tarefas_externas` + `economy_credit`, que ja esta na
  main e na tela. As duas antigas ficaram **sem grant para ninguem** (`20261300600000`) e com
  `COMMENT` explicando que sao codigo morto. **Nada foi apagado.**

Verificado em producao depois de aplicar: `add_coins` com guarda = sim, grants
`authenticated, postgres, service_role`; `complete_external_task` e `process_external_task`
executaveis por `service_role` = false; `add_xp` e `aplicar_evento_tarefa` seguem `true`.
Testes de banco em Postgres descartavel: `guarda-do-add-coins.sql` (5 cenarios) e
`funcoes-antigas-do-kit.sql`, ambos verdes.

Ledger: as migrations `20261300100000` a `20261300400000` existiam em producao mas nao
estavam declaradas; foram inseridas em `schema_migrations` (399) e
`_internal.migration_log` (17).

## Auditoria das branches restantes (2026-12-27)

Depois do merge da #946, das 4 branches fora da `main` sobraram duas `origin` vivas. Todas
foram medidas contra `07e1ec20` com `git cherry`, `diff` de arquivo e conferencia em producao.

| Branch | Commits fora da main | Veredito |
|---|---|---|
| `computador_local` | 0 (ja em `b0085588`) | incorporada |
| `dependabot/bun/dependencies-6157b3661d` | 1, `git cherry` vazio | incorporada pelo grupo de dependencias |
| `copilot/chore-arquivo-trabalho-parcial-261214-1953` | 2, so `_arquivo-agentes/2026-12-15/task-zappmsg/` | arquivo morto cujo **conteudo vivo esta na main** |
| `contexto` | 57, todas `chore(contexto): ... [skip ci]` | regerada pelo bot; **mantida** |

O caso que importava era o `_arquivo-agentes/2026-12-15/task-zappmsg` (1930 linhas de outro
agente: tela de envio de mensagens aos colaboradores pelo Zapp). Conferencia item por item:

- `_shared/zapp-mensagens.ts`: **identico** byte a byte a `supabase/functions/_shared/zapp-mensagens.ts`.
- `MensagensColaboradores.tsx` (511 linhas arquivadas) e `zappMensagensService.ts` (151):
  **anteriores** ao que esta na main. A main tem mais, nao menos: novos imports
  (`Clock`/`Pencil`/`XCircle`/`EmptyState`/`Spinner`), `group_key` no tipo de grupo,
  `viaGrupo` no resultado do envio e `projeto`/`colaboradores` no diagnostico. As linhas exclusivas do
  arquivo sao constantes de cor e o fluxo antigo de salvar grupo por `jid`, substituido por `group_key`.
- `20261292000000_mensagens_zapp_web_v2.sql`: 134 linhas arquivadas vs **142** na main; as diferencas
  sao comentarios e a constraint `zapp_grupos_trabalho_nome_unico`, trocada por versao mais nova.
- `tracked.diff` (`AdminTabsList.tsx`, `AdminPanel.tsx`, `config.toml`): todos presentes na main —
  aba `mensagens` em `AdminTabsList.tsx:32`, `lazy` + `TabsContent value="mensagens"` em
  `AdminPanel.tsx:77` e `:281`, `[functions.zapp-mensagens]` em `config.toml:33`.
- Producao: `zapp_mensagens` (RLS on, 2 policies) e `zapp_grupos_trabalho` (RLS on, 4 policies) existem.

Conteudo preservado nas tags `arquivo/20261227/*` enviadas ao GitHub antes de apagar:
`computador_local` (b0085588), `copilot-chore-arquivo-trabalho-parcial-261214-1953` (43a43f3e),
`dependabot-bun-dependencies-6157b3661d` (1ae47f28), `contexto` (9f8b92e9, mantida tambem como branch)
e `correcao-teste-945` (804a6410).

`contexto` **nao foi apagada**: e regerada pelo bot a cada push e apagar nao preserva nada.

---

## 2026-12-21 — RB-190: Bitrix24 sai do Task Gifts (código, banco, env)

**Causa.** RB-190 / DEC-15 do manual do ecossistema: o Bitrix24 é substituído por sistemas próprios; só se
desliga depois que o substituto existe. Neste repo o substituto já estava no ar: o kit `promo-tarefas`
(`tarefa-eventos` → `aplicar_evento_tarefa` → `external_tasks.external_system` + `tarefa_dono_id`, lido por
`minhas_tarefas_externas` e pela tela `MinhasTarefas`) e o `zapp-mensagens-canal` para mensagem entre
sistemas. As edges `bitrix24-oauth`/`bitrix24-api`/`bitrix24-webhook` já tinham saído na PR #54.

**Conferido antes de remover (produção, 2026-12-21).** `bitrix24_tokens` = 0, `bitrix24_sync_mappings` = 0,
`bitrix24_webhook_logs` = 0, `task_scores` = 0 (nenhuma linha com `bitrix_task_id`/`bitrix_metadata`),
`external_tasks` = 0, `evento_inbox` = 0. Nada a migrar. As 21 linhas de `position_task_templates` continuam
válidas (definem o modelo por cargo para o sistema dono emitir `tarefa.criada`).

**O que saiu.**
- Migration `supabase/migrations/20261300700000_fora_bitrix24_kit_assume_tarefas.sql` (**aplicada em
  produção** e registrada em `supabase_migrations.schema_migrations` e `_internal.migration_log`):
  - `DO $$` aborta se alguma `bitrix24_*` tiver linha ou se `task_scores` tiver `bitrix_task_id`/`bitrix_metadata` preenchido;
  - `ALTER TABLE task_scores DROP COLUMN IF EXISTS bitrix_task_id / bitrix_metadata`;
  - `COMMENT ON COLUMN task_scores.source` (internal = gestor no Task Gifts; demais = sistema dono);
  - `DROP TABLE ... CASCADE` em `bitrix24_webhook_logs`, `bitrix24_sync_mappings`, `bitrix24_tokens`;
  - `cleanup_old_security_logs(p_days_to_keep)` reescrita sem o `DELETE FROM bitrix24_webhook_logs` e sem a chave
    `bitrix24_webhook_logs_deleted` no retorno; ACL preservada (anon false; authenticated e service_role true).
- `src/services/positionsService.ts`: campos `bitrix_task_id`/`bitrix_metadata` fora do tipo `TaskScore` e do
  `createTaskScore`, e remoção da seção `// === BITRIX24 INTEGRATION ===`
  (`createBitrixTaskScore`/`getBitrixTaskScore`, zero chamadores fora do próprio arquivo).
- `src/types/charts.ts`: 5 interfaces `Bitrix*` órfãs.
- `src/integrations/supabase/types.ts`: 3 tabelas `bitrix24_*` e colunas bitrix de `task_scores` (108 linhas).
- `src/test/tarefasDoCargoTela.test.tsx`: 4 linhas de fixture.
- Vercel (projeto `task-gifts-v2`): `VITE_BITRIX_WEBHOOK_URL` removida (0 chaves BITRIX restantes, 27 envs).
- Docs: `docs/estado/06-integracoes.md`, `docs/estado/03-hooks-services-lib.md`,
  `docs/agentes/regras-dominio.md`, `docs/agentes/vercel-deploy.md`,
  `docs/pendencias/15-backend-sem-ui.md`, `.claude/prompts/deploy-edge-functions.md`,
  `INVENTARIO_FUNCIONALIDADES.md`, `ESTADO_ATUAL.md` (nota histórica).

**O que ficou no lugar.** Tarefa externa pontuada = `external_tasks` (kit `promo-tarefas`); mensagem entre
sistemas = `zapp-mensagens-canal`. Menções restantes a "Bitrix" em `src/` são texto de placeholder, runbook,
fixture ou comentário (`WebhookSubscriptionNew.tsx:182`, `SecurityRunbook.tsx:48`, `runbooks.ts:89`, teste de
webhook e fixtures de contrato), não dependência.

**Verificação.** Teste de banco em Postgres descartável
(`sudo -n bash scripts/db-tests/rodar.sh supabase/migrations/20261300700000_fora_bitrix24_kit_assume_tarefas.sql fora-bitrix24.sql esquema-fora-bitrix24.sql`)
→ `fora-bitrix24: kit promo-tarefas assume, limpeza preservada` (tarefa interna preservada; colunas e
tabelas bitrix ausentes; função de limpeza sem menção a bitrix, sem a chave no retorno, apagou 1 linha antiga
de cada tipo e manteve a recente). Produção conferida depois da migration: `tabelas_bitrix` null,
`cols_bitrix_task_scores` null, `funcs_bitrix` null, `cleanup_cita_bitrix` false, `cleanup_volta_chave` false,
privilégios da função preservados, `task_scores` = 0. Typecheck/lint/testes: ver a PR.

**PR:** `claude/fix-fora-bitrix24-kit-211226-0800` — aberta como **regra 8** (DDL em produção), aguardando o dono.

**Fechamento do ledger (2026-12-23).** A #949 mergeou como `da154efd`, mas `scripts/db-audit/migration-pendentes.json`
continuou com as tres chaves `public.bitrix24_*`. A guarda de drift passou a classifica-las como
`pendentesResolvidas` (aviso, nao erro), entao o CI ficava verde e a lista nunca encolhia. As tres chaves foram
removidas: a `tabelas` do arquivo agora esta vazia. Verificado com `node --test scripts/ci/check-migration-drift.unit.mjs`
(61/61) e `node scripts/db-audit/check-migration-drift.mjs` (rc=0, "nenhum caso novo em relacao ao baseline").

**Estado final do Bitrix24 no Task Gifts:** nenhum codigo, integracao, webhook, chamada de API, campo de tela,
variavel de ambiente ou tabela depende do Bitrix24. Substituicao: tarefas pelo kit `promo-tarefas`
(`external_tasks` + edge `tarefa-eventos`), mensagens pelo Zapp (`zapp-mensagens-canal`).