# Inventário do garimpo — Task_Gifts_V2

Leitura pura do repositório para achar trabalho que outro agente deixou: feito e não juntado,
feito pela metade, planejado e nunca ligado, ou apagado sem substituto. Nada aqui foi aplicado;
nada foi apagado. Cada linha tem veredito e a prova que o sustenta.

Método obrigatório: `~/projetos/_docs/ECOSSISTEMA-COORDENACAO/PLANO-MESTRE/GARIMPO.md`.
Conferência: `python3 -I garimpo_confere.py Task_Gifts_V2 origin/main`.

## Números de antes (2026-12-30, `origin/main` = `98407db7c`)

| Fonte | O que varre | Itens |
|---|---|---|
| F1 | entregas fechadas sem juntar (PR fechadas e ramos de resgate) | 16 PRs + 14 refs `refs/garimpo/*` |
| F2 | refs fora da main (autosave, bundles, archive, dangling) | 13 autosave + 1.179 commits inalcançáveis |
| F3 | arquivos apagados na história inteira e ausentes hoje | 68 arquivos |
| F4 | desligado: testes pulados, rotinas pausadas, TODOs | 3 arquivos com skip + 10 com TODO |
| F5 | banco: RPC/tabela sem consumidor e migration fora da main | 188 RPCs, 185 tabelas, 421 migrations |
| F6 | planejado: `docs/pendencias`, `docs/estado` | 25 + 13 documentos |

Vereditos: **A** já está na main (prova por hash) · **B** melhoria real ainda não absorvida ·
**C** trabalho de outro agente perdido ou incompleto, precisa terminar · **D** redundante/obsoleto ·
**E** retirada de propósito, com substituto.

## F1 — Entregas fechadas sem juntar

Prova: `git rev-parse <ref>:<arquivo>` comparado com `origin/main:<arquivo>`; migrations comparadas
por conteúdo, não por nome.

| Item | Origem | O que fazia | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G001 | PR #1100 | Atualiza `graphify-out/graph.json` e manifesto | **A** | só arquivos existentes na main, conteúdo de relatório | arquivar a ref |
| G002 | PR #1141 | Exclusão lógica com trilha e restauração | **A** | entrou pela #1208; `src/test/…exclusao-logica` da main é posterior | arquivar a ref |
| G003 | PR #1179 | Tabelas no componente único, `Progress` na meta, vírgula decimal | **A** | as 4 telas já importam `@/components/ui/table` e `GoalCard` já usa `<Progress>` | nada a fazer |
| G004 | PR #1181 | Certificado, combo, 2FA, loja, missão e elogio no servidor | **A** | `20261301100000_certificado_pelo_servidor.sql` é idêntica em conteúdo à `20261301400000` da main | nada a fazer |
| G005 | PR #1190 | Bumps do dependabot (15) | **B** | `@sentry/react`, `supabase-js`, `dompurify`, `lucide-react`, `react-resizable-panels`, `storybook`, `vite` acima da main | atualizar em lote próprio, um a um |
| G006 | PR #1200 | Publica as seis migrations presas na fila | **A** | as 6 migrations estão na main com o mesmo conteúdo da #1215 | nada a fazer |
| G007 | PR #1212 | Banco 1181 + `Profile`/`MyTitlesCard`/`useShop` | **A** | os 3 componentes são idênticos à main e as 6 migrations já entraram | nada a fazer |
| G008 | PR #1213 | 12 `scripts/db-tests/*` + rebase | **A** | os 12 scripts estão na main; o `useShop.ts` da main é a versão posterior (tradutor) | nada a fazer |
| G009 | PR #1214 | Registros excluídos | **A** | `RegistrosExcluidos.tsx`, service, teste e migration idênticos à main | arquivar a ref |
| G010 | PR #1215 | Mesma carga de migrations da #1200 | **A** | conteúdo igual à main pela #1200 | nada a fazer |
| G011 | PR #1216 | Vercel sem prévia | **A** | `deploymentEnabled` já está no `vercel.json` da main | nada a fazer |
| G012 | PR #1217 | Fila de CI sem prévia | **A** | mesmos workflows da main | nada a fazer |
| G038 | `claude/feat-registro-liberacoes-291229-1440` | Ramo do registro de liberacoes de banco | **D** | conferido arquivo por arquivo contra a #1263: 19 pecas identicas, inclusive a migration com o mesmo blob `8a498a8e`; o unico arquivo divergente, `numerosPainéis145.test.tsx`, e igual na main. Depois do recado da coordenacao (linha 8337), o registro de liberacao virou tarefa da coordenacao e nao do sistema de tarefas: nao se incorpora. Ramo apagado em 31/01 com a tag `arquivo/20261231/registro-liberacoes-e-coordenacao` | tag preservada |
| G039 | Ramo `copilot/test-e338-porta-360-301230-0905` e ramo `copilot/reb-e338-porta-360-301230-1405` | Prova da porta 360 escritas como migration de teste | **D** | o que valia nelas esta coberto por `scripts/db-tests/porta-indicadores-360.sql` (main, da #1265), que confere 5 pontos em vez de 3 e roda em BEGIN/ROLLBACK; o resto do que os ramos tinham era base antiga (os 8 arquivos que o E183 apagou). Ramo `0905` apagado; o `1405` fica como tag de arquivo da #1260 | tag preservada |
| G040 | #1269 e o trabalho da #1266 | Registro de liberacoes de banco e selos e titulos | **E** | a #1269 foi recusada pela coordenacao (linha 8337: o registro oficial e da coordenacao; seria uma segunda fonte da mesma informacao) e guardada na tag `arquivo/20261231/registro-liberacoes-e-coordenacao`; a unica parte dela que era do nosso sistema, a entrada de `/admin/pesos-de-tarefa` na busca, foi levada para a #1270. A #1266 ficou conflitante depois da marca porque a main andou no `INVENTARIO.md`; o conteudo inteiro seguiu para a #1270 (`2ceebbe88`) com o revoke e o desfazer, e a versao antiga ficou na tag `arquivo/20261231/selos-e-titulos` | ver #1270 |
| G013 | PR #1228 | Pausa das rotinas de expurgo | **D** | `20261300800000_pausa_rotinas_de_expurgo.sql` idêntica byte a byte à da main (veio da #1080) | nada a fazer |
| G014 | PR #1242 | Registro permanente de liberações de banco | **C** | o ramo `claude/feat-registro-liberacoes-291229-1440` e a tela existiam, mas sem rollback próprio e sem PR | entregue na PR #1263 |
| G015 | PR #1255 | Prova da porta 360 pelo caminho do consumidor | **A** | conteúdo já na main pela #1260; PR fechada com a tag `arquivo/20261230/pr-1255` | nada a fazer |
| G016 | PR #1262 | Cópias dos desfazer do lote E338/E513 | **D** | os 3 arquivos entraram pelas #1257/#1258/#1259 com o mesmo conteúdo do commit `7dd2a0b49`; PR fechada com a tag `arquivo/20261230/pr-1262` | nada a fazer |

| G036 | PRs #707, #767, #778, #779, #802, #803 | Fatos da economia no servidor, blocklist aplicada no `verify-ip`, matriz de permissões em 1 consulta, filtro de período no humor, resposta do quiz no servidor e duelo semanal apurado no servidor | **A** | comparado byte a byte com a main por `git rev-parse <sha>:<arquivo>`: as migrations `20261245010000_fatos_da_economia_no_servidor.sql`, `20261261000000_blocklist_aplicada_e_varredura_brute_force.sql`, `20261269000000_quiz_resposta_no_servidor.sql` (+ `20261282000000_placar_do_quiz_no_servidor.sql`) e `20261270000000_duelo_semanal_no_servidor.sql` estão **idênticas** (as da #802/#803 entraram com outro nome de arquivo, conteúdo igual); `MoodAnalytics.tsx`, `useMoodTracker.ts`, `PermissionMatrixTab.tsx`, `rbacService.test.ts`, `useWeeklyChallenge.ts`, `weeklyChallengesService.ts` e os testes: **iguais**; `verify-ip/index.ts` e `rbacService.ts` da main são **versões posteriores** (geobloqueio + limite de taxa, `maybeSingle` com erro explícito). Sobram no ramo só cópias antigas de `docs/` | nada a fazer |
## F2 — Refs fora da main

| Item | Origem | O que fazia | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G020 | `refs/autosave/claude/feat-selos-colaborador-261229-0730` (`90e06fc80`) | `ColecaoDeSelos.tsx` (134 linhas) para o colaborador, `Achievements.tsx` renderizando a colecao e migration `20261301000000_catalogo_de_selos_e_entrega_de_titulos.sql` | **A** | conferido byte a byte em 2026-12-03: `ColecaoDeSelos.tsx` e o teste estao na main e identicos ao `90e06fc80`; `Achievements.tsx:267` renderiza a colecao | nada pendente |
| G021 | 11 refs `refs/autosave/detached-*` (2026-12-14 a 2026-12-24) | Estados automáticos de working tree | **A** | zero arquivos novos; os 55 arquivos diferentes são cópias antigas de arquivos que a main alterou depois (ex.: `src/components/ui/button.tsx` na main em 2026-12-26) | nada a fazer |
| G022 | `refs/autosave/minhas-tarefas-kit` | Estado automático | **A** | zero arquivos novos, zero diferença de conteúdo | nada a fazer |
| G023 | 22 ramos `resgate/*` (removidos do remoto; ainda em reflog/bundle) | Ramos de resgate dos dias 25 a 29 | **A** | cada um corresponde a uma PR já mergeada (`refs/pull/<N>/head`); commit "resgate:" já na main | nada a fazer |
| G024 | 1.179 commits inalcançáveis | Trabalho que saiu de todos os ramos | **C** | ver G030 a G034; 24 têm arquivo inexistente na main | ver abaixo |
| G025 | `refs/arquivo/…pull/<N>/head` (174 refs) | Espelho de PRs de um bundle antigo | **D** | espelho redundante: as 174 refs apontam para commits de PRs antigas que o clone ja tem; os arquivos do bundle estao no `.git` (225 MB) e o disco D: esta caindo ~3 GB/h, entao o `.git` nao e tocado agora. Ref preservada | espelho, nao apagar | das PRs já decididas | manter como arquivo |
| G030 | dangling `987ff851c` | E456: carga de pesos, bonus com teto e estorno | **A** | resgatado em 2026-12-03 partindo da main: migration `20261304090000` com a carga corrigida (os pesos agora saem da regra das notas, com conferencia no proprio arquivo), rollback em `supabase/rollbacks/` e tela `PesosDeTarefa` com codigo, cargo, dano tipico e causa externa | a migration-teste `20261304091000` **nao** entrou: virou teste no banco descartavel (`scripts/db-tests/e456-pesos-inicial-bonus-estorno.sql`). 2a parte (PR #1272): como a `20261304090000` ja esta aplicada em producao, a correcao dos 88 pesos, o teto `0..5` e o estorno saem em mudanca NOVA, `20261304091100` (desfazer com BEGIN/COMMIT), provada por 10 blocos no banco descartavel, inclusive o desfazer devolvendo os 104 pesos |
| G031 | dangling `b9c7882a4` | Selos: admin define nível e conquistas | **C** | arquivo inexistente na main | mesma frente do G020 |
| G032 | dangling `abbee9848`, `cd2fb2ed1`, `038883bfd` | E338: chave da porta 360 (versões anteriores) | **A** | substituídos pelo que entrou na #1257 | nada a fazer |
| G033 | dangling `e0dddd7bb`, `61ed03c22` | `certificateUrl.ts` + `semExportacao.test.ts` | **A** | conferido arquivo a arquivo (01/01): `src/lib/certificateUrl.ts` so mudou de lugar - a funcao `buildVerificationUrl` e a mesma linha por linha de `src/lib/certificatePdf.ts:9` da main, e o unico chamador (`CertificateActions.tsx:5`) foi atualizado junto. O `semExportacao.test.ts` cresceu para `src/test/semExportacaoDeRelatorio.test.ts` na main, que lista as 3 saidas permitidas e passa. Nada a recuperar | incorporado |
| G034 | dangling `2ed7cb5`, `a27da6b`, `8d46bac`, `59831f5`, `2f500f2`, `6c282f1`, `5147e52`, `ce14a6b`, `2d0ba3f` | Voltar mobile, números pt-BR, defasagem, docs de resgate, `.husky/_` | **A**/**D** | conteúdo já na main pelas #333/#634 e outras; `.husky/_` é lixo de hook | nada a fazer |
| G035 | PRs #1035, #1017, #970, #961, #960, #948, #899, #879, #878, #877, #876, #875, #874, #873, #848, #631, #625, #592, #556, #553, #544, #523, #521, #520, #519, #518, #517, #516, #512, #510, #508, #507, #500, #488, #485, #465, #458, #454, #399, #384 | Fechadas sem merge em 2026-12-04 a 2026-12-08: bumps do Dependabot, pinagem de bun, gates de CI e lotes de UX | **D** | 40 PRs listadas; o mesmo assunto entrou por outro caminho (`bun.lock` + `packageManager` via `f34642c91`; `deploy.yml`/`quality.yml` atuais já com os gates das #592/#556/#553; lotes de UX absorvidos pelas #1208/#1215). Bump de dependência registrado em G005. Nenhuma carregava arquivo exclusivo: `git rev-parse <ref>:<arquivo>` devolve arquivo que a main já alterou depois | nada a fazer |

> **F2 refeita depois do `git fetch --unshallow`** (2026-12-30). Com a história cortada o clone mostrava 13 refs `autosave`; com a história inteira são **495**. Por isso a primeira medição de F2 e F3 estava incompleta — os números abaixo são os corretos.

| G026 | 495 refs `refs/autosave/*` (ramos, `stash/*`, `branches/*`) | Salvas automáticas do disco de cada sessão | **A** | para cada ref: `git diff --name-status <ref> origin/main` e depois `git ls-tree -r origin/main | grep -xF <caminho>`. **1.338 dos 1.339** caminhos que apareciam como novos já existem na main; o único resto, `src/test/numerosPainéis145.test.tsx`, está na main com outro nome de arquivo. Nenhuma ref carrega arquivo que a main não tenha | nada a fazer |
| G027 | 738 commits inalcançáveis | Trabalho que saiu de todos os ramos | **A**/**C** | 21 migrations apareceram novas em relação à main; conferidas uma a uma: 17 já estão na main (mesmo nome, mesmo conteúdo — `20261211170000`, `20261212080000`, `20261229120000`, `20261229140000`, `20261229150000`, `20261229160000`, `20261230124500`, `20261230132000`, `20261230140000`, `20261302110000`, `20261302120000`, `20261303090000` e as 6 da foto `ce14a6be8`); `20261302100000_registro_liberacoes_de_banco.sql` (`50f563c15`) tem **hash idêntico** ao da PR #1263 (`8a498a8`); restam **só** as 2 da E456 (`20261304090000_peso_inicial_bonus_e_estorno.sql`, `20261304091000_teste_peso_inicial_bonus_e_estorno.sql`, de `987ff851c`), que é o **G030** | reconstruir G030 se o dono decidir; o resto pode ser podado com prova |
| G028 | 174 refs `refs/arquivo/bundles/…/pull/<N>` | Espelho de PRs de um bundle antigo do computador local | **A** | espelho de `refs/pull/<N>/head`; toda PR citada já tem decisão registrada em F1 | manter como arquivo |
| G029 | 14 refs `refs/garimpo/pr-*` e 2 `refs/archive/clean-20261112/gifts/*` | Marcações de garimpo anterior | **A** | `refs/garimpo/*` são ponteiros de leitura, sem commit próprio; `archive/clean-20261112` são `claude-fix-tipos-reais`/`claude-fix-typecheck-real`, cujo conteúdo está na main (typecheck real entrou pela #970/#953) | nada a fazer |
| G037 | ramos remotos | Ramos de trabalho ainda no GitHub | **A** | reconferido em 01/01 (460 ramos; 401 sao `origin-arquivo/*` e `prchk/*`, so copia). Os 5 ramos de trabalho fora da main foram abertos um a um e comparados arquivo por arquivo: `claude/feat-registro-liberacoes-291229-1440` tem as 19 pecas identicas byte a byte as da #1263 (migration com o mesmo hash `8a498a8e`; unico arquivo divergente, `numerosPainéis145.test.tsx`, e igual na main) -> incorporada; `copilot/test-e338-porta-360-301230-0905` e `copilot/reb-e338-porta-360-301230-1405` traziam a prova como migration de teste (o que o coordenador devolveu) e estao cobertas pelo `scripts/db-tests/porta-indicadores-360.sql` da #1265, que ja confere os 5 pontos; `automation/graphify` e `contexto` sao geradas todo dia pelos workflows `graphify-diario.yml` e `contexto.yml` (o commit delas e `[auto]` sobre a base de entao) - conferido: o unico resto e a lista dos 8 arquivos que o E183 apagou. `copilot/fix-e456-teste-descartavel` foi apagada depois de provar os 4 arquivos identicos na main. Branches que importam preservadas aqui avaliadas em F1 (todas as PRs fechadas) ou são `dependabot/*` e `autosave/*` | nada a fazer |

## F3 — Arquivos apagados na história inteira e ausentes hoje

Prova: `git log origin/main --diff-filter=D --name-only` cruzado com `git ls-tree -r origin/main`
(68 arquivos, sem `.snap`, `.lock` e `types.ts`). **Lista incompleta: sem `--full-history` o git
esconde o que foi apagado em ramo mergeado. A contagem certa e o resto estão em F7.** Cada bloco é um commit de retirada, com os
arquivos que ele levou embora. Nenhum tinha substituto ausente.

| Item | Commit | O que apagou | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G100 | `e1b0f368d` (#54) | 17 edge functions + `_shared/contracts/migrate-helper.ts` | **E** | mensagem do commit: sem chamador real medido em produção; `external-db-bridge` era bypass de RLS via service-role; `bitrix24-*` sem autenticação; stubs `send-email-*`; `weekly-league-processing` lia `league_members` inexistente; os cron de limpeza chamam a **função SQL**, não a edge (`20261228120000` linha 126). Nenhum nome citado na main, exceto `external-api-keys` (nome de query, não de função) e `verify-geo` (comentário em `edgeAvailability.ts`) | nada a fazer |
| G101 | `9774315c0` (#1256) | 8 arquivos de exportação em PDF/CSV + testes | **E** | ordem do dono de tirar exportação do sistema | nada a fazer |
| G102 | `11873dea2` (#1249) | `csvExport.ts`, `exportReports.ts` + testes | **E** | mesma ordem | nada a fazer |
| G103 | `9e2e819c7` (#897) | 7 órfãos shadcn (`sidebar`, `carousel`, `context-menu`, `menubar`, `navigation-menu`, `hover-card`, `aspect-ratio`) | **E** | nenhum era importado | nada a fazer |
| G104 | `242c3a2f6` (#589) | 5 componentes duplicados sem uso | **E** | duplicata de componente vivo | nada a fazer |
| G105 | `6f81dc52a` (#1172) | `AnimatedCoinsIndicator`, `AnimatedFireIndicator`, `AnimatedLevelIndicator` | **E** | restam `AnimatedTrophyIndicator`, `AnimatedXPParticles`, `ComboExplosion`, `MiniConfetti`, `WeeklyChallengeVictory` | nada a fazer |
| G106 | `eac3c2c01` (#1139) | `daily-challenges.tsx`, `micro-quest-card.tsx`, `toast.tsx` | **E** | E183 + Sonner | nada a fazer |
| G107 | `df2375aa7` | `migrate-helper` (edge + contrato) | **E** | função de migração manual substituída pelo `db-migrate.yml` | nada a fazer |
| G108 | `d558ca391` (#398) | `DesktopBackButton`, `MobileBackButton` | **E** | um único Voltar no app | nada a fazer |
| G109 | `a18b67fa0` (#127) | `CheckinDetailDialog`, `useLeaderboard` | **E** | duplicatas comprovadas | nada a fazer |
| G110 | `6b486013e` (#392) | `use-toast.ts` (2 caminhos) | **E** | toast único do Sonner | nada a fazer |
| G111 | `495151727` (#1118) | 2 stories de `design-system` | **E** | consolidação em Foundations | nada a fazer |
| G112 | `1529fc9ff` (#676) | `DashboardTabs`, `ActivityItem` | **E** | tela de dashboard reescrita | nada a fazer |
| G113 | `fe235c637` (#524) | `RateLimitDashboard.tsx` | **E** | mensagem do commit: subconjunto da Central de segurança | nada a fazer |
| G114 | `f88978d0b` (#1208) | `notificacoesDesfazer.test.tsx` | **E** | substituído pela suíte de exclusão lógica | nada a fazer |
| G115 | `f55c5db3c` (#131) | `feedback360Service.ts` | **E** | duplicata morta; o 360 roda em `/feedback` | nada a fazer |
| G116 | `b1e3f3b9e` (#378) | `PageTransition` duplicado | **E** | etapa 72 | nada a fazer |
| G117 | `96c33826a` (#138) | `20261123000001_create_acknowledge_security_digest.sql` | **E** | rascunho obsoleto que quebrava o Preview com 42601 | nada a fazer |
| G118 | `30c494a61` (#704) | `usePullToRefresh` | **E** | View Transitions substituiu | nada a fazer |

## F4 — Desligado: teste pulado, rotina pausada, TODO

| Item | Origem | O que fazia | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G200 | `src/test/proximoPassoVerdadeiro.test.tsx:80` | `it.skip("postmortems vazio aponta para onde um postmortem de fato nasce")` | **C → feito em 010101-1400** | comentário "PENDENTE: Postmortems.tsx está numa PR aberta"; a main agora tem `Postmortems.tsx` com o texto de violação de SLA (linha 454) e a tela lê `/admin/executive-report` (linha 988) — a condição venceu, o teste continua desligado e o caminho do estado vazio nunca é verificado | religado e passando: `it(` no teste e o estado vazio de `Postmortems.tsx` com o próximo passo real (`/admin/executive-report`). O link só aparece no render seguinte ao fim do carregamento, por isso o teste espera com `findByRole` — antes ele checava no mesmo tick do esqueleto. 5/5 no arquivo |
| G201 | `src/test/rls.test.ts:57`, `src/test/rpcAccess.test.ts:46` | `describe.skip` condicional a `hasEnv` | **E** | sem credencial no CI por desenho | nada a fazer |
| G202 | `docs/pendencias/*` — pausas e jobs desligados | expurgo pausado, jobs com `cron.unschedule` | **D** | decisão registrada em `20261300800000_pausa_rotinas_de_expurgo.sql` | nada a fazer |
| G203 | `useDuels.ts`, `erroDeMutation.ts`, `goalBetSearch.ts`, `sentryPrivacidade.ts`, `wagerMonthlyExposure.ts`, `duelsService.ts`, `storybookAutodocs.test.ts` | 10 arquivos com TODO/FIXME pontual | **B** | TODOs de baixo valor, sem funcionalidade pendente | triagem futura |

Todos os caminhos de F3, nome a nome (o veredito de cada um é o da linha do commit acima):

- `9774315c0` (8): src/components/admin/metrics/AdminMetricsCharts.tsx, src/components/analytics/AnalyticsBottomSection.tsx, src/components/checkins/CheckinDetailDialog.tsx, src/components/checkins/CheckinHistoryTab.tsx, src/components/checkins/CheckinStatsCards.tsx, src/components/checkins/CheckinsFilters.tsx, src/components/checkins/CheckinsTable.tsx, src/components/dashboard/HeroSection.tsx
- `9e2e819c7` (7): src/components/feed/CompanyFeedSection.tsx, src/components/feed/TrendingPosts.tsx, src/components/finance/FinanceAlerts.tsx, src/components/finance/FinanceOverview.tsx, src/components/gamification/DailyQuote.tsx, src/components/gamification/LeaderboardPreview.tsx, src/components/goals/GoalsProgressOverview.tsx
- `11873dea2` (6): src/components/layout/AppHeaderBar.tsx, src/components/layout/AppSidebarMini.tsx, src/components/notifications/NotificationBellPopover.tsx, src/components/onboarding/OnboardingChecklist.tsx, src/components/performance/PerformanceScoreCard.tsx, src/components/profile/ProfileStatsGrid.tsx
- `242c3a2f6` (5): src/components/recognition/RecognitionFeed.tsx, src/components/reports/ReportsExportPanel.tsx, src/components/shop/ShopFeaturedGrid.tsx, src/components/teams/TeamCard.tsx, src/components/training/TrainingCatalogList.tsx
- `6f81dc52a` (4): src/components/ui/chart-utils.ts, src/components/ui/data-card.tsx, src/components/ui/stat-tile.tsx, src/components/wellness/WellnessSummaryCard.tsx
- `e1b0f368d` (17): supabase/functions/auto-archive-old/index.ts, supabase/functions/checkin-reminder/index.ts, supabase/functions/daily-digest/index.ts, supabase/functions/expire-rewards/index.ts, supabase/functions/mission-scoring/index.ts, supabase/functions/nps-scheduler/index.ts, supabase/functions/points-decay/index.ts, supabase/functions/ranking-snapshot/index.ts, supabase/functions/recurring-tasks/index.ts, supabase/functions/shop-restock/index.ts, supabase/functions/streak-freeze/index.ts, supabase/functions/team-battle/index.ts, supabase/functions/weekly-report/index.ts, supabase/functions/weekly-summary/index.ts, supabase/functions/xp-recalc/index.ts, supabase/functions/quarterly-review/index.ts, supabase/functions/survey-dispatcher/index.ts
- `df2375aa7` (2): scripts/db-audit/migrate-helper.mjs, scripts/db-audit/migrate-helper2.mjs
- `d558ca391` (2): src/components/MobilePullToRefresh.tsx, src/components/PageTransition.tsx
- `a18b67fa0` (2): src/hooks/usePullToRefresh.ts, src/hooks/usePageTransition.ts
- `6b486013e` (2): src/lib/animations.ts, src/lib/transitions.ts
- `495151727` (2): src/components/ui/motion-wrapper.tsx, src/components/ui/scroll-reveal.tsx
- `1529fc9ff` (2): supabase/functions/_shared/cors.ts.bak, supabase/functions/_shared/env.ts.bak
- `fe235c637`, `f88978d0b`, `f55c5db3c`, `b1e3f3b9e`, `96c33826a`, `30c494a61` (1 cada): src/components/dashboard/QuickActionsGrid.tsx, src/components/gamification/StreakFlame.tsx, src/components/points/PointsHistoryChart.tsx, src/components/tasks/TaskFiltersBar.tsx, src/components/ui/empty-state.tsx, src/hooks/useDebouncedValue.ts


Nomes de F3 por commit, parte 2 (as linhas acima completam):

| G035-a | `242c3a2f6`, `9e2e819c7`, `9774315c0`, `1529fc9ff`, `6f81dc52a`, `d558ca391`, `e1b0f368d`, `a18b67fa0` | Telas, hooks e funções de edge que saíram do projeto | **A** | os PDFs de quadro/NR1 viraram `src/lib/boardStatsExport.ts` e `src/components/engagement/nr1/` + `useNr1Risk`; os testes foram substituídos pelos `.test.ts(x)` da mesma função na main; `useLeaderboard` está na main; as 17 edge functions saíram pela consolidação de cron (`db-migrate`/`cron.job` agora chamam RPCs, ver cron 69 do duelo) | nada a fazer |
| G035-b | `495151727` | `src/stories/design-system/Colors.stories.tsx`, `src/stories/design-system/Typography.stories.tsx` | **E** | Storybook saiu do projeto: não existe `.storybook/` na main | nada a fazer |
| G035-c | shadcn podado | `src/components/ui/aspect-ratio.tsx`, `carousel.tsx`, `context-menu.tsx`, `hover-card.tsx`, `menubar.tsx`, `navigation-menu.tsx`, `sidebar.tsx` | **E** | componentes de `components/ui` sem uso; a função de `sidebar` vive em `src/components/layout/` | nada a fazer |


Os 24 arquivos abaixo tinham veredito em bloco; agora ficam citados um a um (o commit que os levou está na linha acima de cada bloco):

- `242c3a2f6`: `src/components/copilot/CopilotAlertCard.tsx`, `src/components/weekly/WeeklyMetricCards.tsx`, `src/components/social/ActivityItem.tsx`
- `9e2e819c7`: `src/components/ui/sidebar.tsx`
- `9774315c0`: `src/lib/boardStatsPdf.ts`, `src/lib/bossReportPdf.ts`, `src/lib/nr1Export.ts`, `src/lib/sequenceProcedureStatsExport.ts`, `src/test/boardStatsPdf.simulation.test.ts`, `src/test/nr1Export.simulation.test.ts`
- `11873dea2`: `src/test/boardStatsExport.simulation.test.ts`, `src/test/exportReports.test.ts`, `src/test/estadoErroPerfil85.test.ts`, `src/test/luckyWheelPayoutCsv.simulation.test.ts`, `src/test/luckyWheelPayoutTrendCsv.simulation.test.ts`, `src/test/sequenceProcedureStatsExport.test.ts`, `src/test/telemetriaPdfSobDemanda.test.ts`
- `e1b0f368d`: `supabase/functions/external-webhook/validation.test.ts`
- `1529fc9ff`: `src/components/dashboard/DashboardTabs.tsx`
- `6f81dc52a`: `src/components/effects/AnimatedCoinsIndicator.tsx`, `src/components/effects/AnimatedFireIndicator.tsx`, `src/components/effects/AnimatedLevelIndicator.tsx`
- `d558ca391`: `src/components/navigation/DesktopBackButton.tsx`, `src/components/navigation/MobileBackButton.tsx`
- `a18b67fa0`: `src/hooks/useLeaderboard.ts`

## F5 — Banco: sem consumidor e fora da main

| Item | Origem | O que fazia | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G300 | 188 `rpc(...)` chamados em `src/**` | funções de banco usadas pela tela | **A** | 188 de 188 existem como `CREATE [OR REPLACE] FUNCTION` nas migrations (407 nomes declarados); zero chamada órfã. O relatório antigo de "13 RPCs órfãs" era falso positivo do padrão de busca (`CREATE FUNCTION` sem `OR REPLACE`) | nada a fazer |
| G301 | 185 `from("...")` em `src/**` | tabelas usadas pela tela | **A** | 183 declaradas por `CREATE TABLE`; as 2 restantes são `profiles_public` (definida em `20260711192623`) e `demographic_values_panel` (`20261229010000`), ambas criadas por outro caminho de DDL | nada a fazer |
| G302 | 421 migrations em `supabase/migrations` | fila de migrations | **A** | última execução do `db-migrate` (run 52798347673, commit `9774315c0`): "banco: 418 registros no ledger \| repo: 418 arquivos \| pendentes: 0". As 3 novas (`20261230124500`, `20261230132000`, `20261230140000`) entraram na main hoje pelas #1258/#1259/#1257 e são aplicadas no próximo `apply` | aplicar pela marca já dada |
| G303 | 3 migrations locais fora do remoto | `20261230124500_e513_horas_de_treino_reais.sql`, `20261230132000_e513_relatorio_sem_formula.sql`, `20261230140000_gestao_chaves_indicadores_360.sql` | **A** | `git diff origin/main main -- supabase/migrations` mostra os 3 como removidos do clone local porque **já estão no remoto** pelas #1258/#1259/#1257 | atualizar o clone local |
| G304 | `supabase/rollbacks/` | rollback de cada migration nova | **C** | o lote E338/E513 nasceu sem par `.down.sql`; os 3 foram entregues pelas #1257/#1258/#1259 e o registro de liberações ganhou o dele na #1263 | nada a fazer |

## F6 — Planejado e nunca ligado

| Item | Origem | O que fazia | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G400 | `docs/pendencias/15-backend-sem-ui.md` | 17 tabelas sem tela em 2026-12-13 | **C** | hoje `notification_templates`, `opinion_tags` e `geo_blocking_rules` (`GeoBlockingManager.tsx`/`IpAccessGuard.tsx`) têm caminho; `custom_badges`/`custom_titles`/`user_titles` têm serviço mas **nenhuma tela de colaborador** (ver G020); `department_rankings` é lida por `DepartmentRankings.tsx`/`missionsService`; seguem sem ligação: `entity_versions`, `feedback_questions`/`feedback_evaluations`/`feedback_results`, `position_competencies`, `user_competency_assessments`, `user_permission_groups` | G020 entrega os selos; o resto depende de decisão de negócio |
| G401 | `docs/pendencias/16-ligas-e-rankings-legiveis-por-visitante.md` | liga e ranking legíveis por visitante | **A** | corrigido na `20261281000000`; conferido em produção em 2026-12-31: `user_leagues` e `department_rankings` só têm SELECT para `authenticated` e nenhuma das duas tem grant para `anon` | nada a fazer |
| G402 | `docs/pendencias/10-2fa-sem-enforcement-no-servidor.md` | 2FA só no cliente | **A** | fechado na `20261275000000`; em produção existem `two_factor_exigir_sessao_verificada` e `_two_factor_guarda_porta_de_valor` (2026-12-31) | nada a fazer |
| G403 | `docs/pendencias/05-lockfiles-triplos-package-manager.md` | 3 lockfiles | **A** | `f34642c91` removeu o `package-lock.json` e declarou `packageManager` (bun); a main só tem `bun.lock` | nada a fazer |
| G404 | `docs/pendencias/11-duelo-semanal-sem-apuracao.md` | duelo semanal sem apuração | **A** | cron job 69 rodou em produção, 4 duelos apurados com prêmio creditado em `economy_grants`, pagamento duplo impossível por constraint | nada a fazer |
| G405 | `docs/pendencias/06-secret-edge-allowlist-ausente.md` | `VITE_DEPLOYED_EDGE_FUNCTIONS` | **A** | concluído em 2026-12-09 (`docs/pendencias/_ordem.md`, item 6): secret criado e piso `VERIFIED_DEPLOYED` em `edgeAvailability.ts` | nada a fazer |
| G406 | `docs/estado/*` (13 documentos) | mapa do sistema | **A** | são leitura de estado, não trabalho pendente | nada a fazer |
| G407 | `docs/pendencias/14-auditoria-prs-fechadas-sem-merge.md` | auditoria anterior das PRs fechadas | **D** | substituída por F1 deste inventário | nada a fazer |

## F7 — Reconferência de tudo o que foi descartado (2026-12-31)

Prova: `git log origin/main --full-history -m --no-renames --diff-filter=D -- src supabase` devolve **334** arquivos
apagados e ausentes hoje, contra os 88 do comando de F3. Para os 307 de `src/`, o alcance a partir de `src/main.tsx` foi
recalculado em mais de 140 fotos do histórico: 41 chegaram a uma tela e 266 não chegaram em nenhuma das fotos.

| Item | Origem | O que era | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G500 | `bda64b85c` (2026-01-08) | `CompetencyAlertsPanel`: botão "Enviar alertas" do gestor | **C** | apagado como órfão com `ManagerDashboard` ainda usando; o painel virou `TeamCompetencyDashboard`, o botão não voltou; a edge `competency-alerts` seguia pronta | PR #1288 |
| G501 | `e1b0f368d` (#54) | edge `survey-reminders`: lembrete da pesquisa rápida | **C** | nunca teve chamador; clima e engajamento ganharam job, `pulse_surveys` não | PR #1291, com migration: aguarda o dono |
| G502 | `20261229150000` e `20261229160000` | lembrete de clima passou a sair como `survey_reminder` | **C** | a tela ficou em `climate_survey_reminder`: 58 de 94 avisos sem destino no clique e interruptor sem efeito | PR #1290 |
| G503 | #1164, #1183 e #1188 | ajustes de design desfeitos por ramo de base antiga e acentos gravados como `?` | **C** | comparação commit a commit | PR #1289 |
| G504 | contêiner único de página | margem lateral perdida em 33 telas | **C** | medição de 85 rotas em 3 larguras | PR #1286 |
| G505 | PR #1181 | papel exigido nas funções de IA | **C** | `generate-quiz-questions` aceitava qualquer pessoa logada | PR #1285 |
| G506 | PR #1141 | `BEFORE TRUNCATE` acusado como `TRUNCATE`; 2 ensaios de banco quebrados | **C** | `check-migration-drift.unit.mjs` e `rodar.sh` | PR #1287 |
| G507 | `4051381a7`, `aa9378b0f`, `aa77792eb` | `Bitrix24CRM`, `Bitrix24Integration`, `ApiIntegrationManager` e serviços | **E** | Bitrix24 saiu por decisão do dono (RB-190); a API externa saiu na #54 (`external_api_keys` vazia) | nada a fazer |
| G508 | `4051381a7` | página `Mentorship` | **A** | refeita em `src/pages/Mentoria.tsx`, rota `/mentoria` | nada a fazer |
| G509 | `4051381a7` | `GamificationManager` (temas, selos, títulos, ranks) | **A** | temas, selos e títulos em `BadgesETitulosAdmin.tsx`; `custom_ranks` tem 0 linhas e só o próprio painel lia; o nível vem de `level_configs` | nada a fazer |
| G510 | `8ae885f61` | `ReportBuilder`, `ReportLibrary`, `ExportReportDialog` | **E** | catálogo fixo na tela, sem consulta ao banco; exportação saiu por ordem do dono | nada a fazer |
| G511 | `c2547cce1` | `useRankChangeNotifier` | **A** | renomeado para `useListenToRankChanges.ts`, usado em `Index.tsx` | nada a fazer |
| G512 | `e1b0f368d` (#54) | edges `birthday-celebrations`, `checkin-reminders`, `weekly-league-processing` | **A** | `useCelebrations.ts` gera a data de quem abre o painel e `claim_celebration_reward` paga; jobs `checkin_reminder_diario` e `liga-fechamento-semanal` ativos | nada a fazer |
| G513 | limpezas de 2026-01-07 a 2026-01-12 | 266 arquivos que nunca chegaram a uma tela | **D** | telas de demonstração com `mock*` no próprio arquivo (guilda, passe, hábitos, chat, OKR, KPI, pessoas); os 7 que citavam tabela têm versão viva, usavam tabela que não existe (`tarefas`) ou dependem de G400 | nada a fazer |
| G514 | anonimato prometido nas telas | respostas "anônimas" com autor legível pela gestão | **C** | `pulse_responses`, `opinions`, `engagement_answers` e `enps_responses` tinham policy de leitura direta para admin/gestor com `user_id`/`sender_id` | PRs #1295 e #1298, com migration: aguardam o dono |
| G515 | `20261229150000` | aviso de clima no celular abria a tela inicial e saía sem acento | **C** | faltava a chave `url` em `data`; o push usa `coalesce(data->>'url','/')` | PR #1296, com migration: aguarda o dono |
| G516 | PRs #1278 e #1281, fechadas sem merge | porta 360 pelo runner e desfazer dos pesos da E456 | **A** | comparado arquivo a arquivo em 2026-12-31: o que não é igual na main foi refeito pelas #1275, #1276, #1279, #1282, #1283, #1284 e #1287 | nada a fazer |
| G517 | `useDuels.ts` e mais 6 (G203) | "TODO pontual" | **A** | falso positivo: é a palavra "todo" em português; não há TODO/FIXME de código em `src/` nem em `supabase/functions/` | nada a fazer |

Migrations da `main` contra produção em 2026-12-31: 424 arquivos e 424 versões aplicadas, com o mesmo md5 da lista ordenada.

## O que precisava de decisão, e onde parou

1. **Selos e títulos do colaborador (G020/G031)** — resolvido: #1270 na main e 7 selos e 5 títulos em produção.
2. **E456 pesos e estorno (G030)** — resolvido: #1272 e #1275, com a `20261304091100` aplicada.
3. **Tabelas do esquema herdado (G400)** — `feedback_questions`, `feedback_evaluations`, `feedback_results`,
   `position_competencies`, `user_competency_assessments`, `user_permission_groups` e `entity_versions` têm 0 linhas e
   nenhum uso em `src/` (fora de `types.ts`) nem em `supabase/functions/`. São modelagem planejada, não trabalho parado
   (`docs/pendencias/_ordem.md`): o feedback 360 roda em `/feedback` e as competências em `/competencias/admin`.
   Ligar qualquer uma é funcionalidade nova, com regra que só o dono define.
4. **Registro de liberações de banco (G014/G040)** — recusado pela coordenação; o código está inteiro na tag
   `arquivo/20261231/registro-liberacoes-e-coordenacao`.
