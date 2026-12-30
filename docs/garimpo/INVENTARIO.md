# InventÃ?Â¡rio do garimpo Ã¢â?¬â? Task_Gifts_V2

Leitura pura do repositÃ?Â³rio para achar trabalho que outro agente deixou: feito e nÃ?Â£o juntado,
feito pela metade, planejado e nunca ligado, ou apagado sem substituto. Nada aqui foi aplicado;
nada foi apagado. Cada linha tem veredito e a prova que o sustenta.

MÃ?Â©todo obrigatÃ?Â³rio: `~/projetos/_docs/ECOSSISTEMA-COORDENACAO/PLANO-MESTRE/GARIMPO.md`.
ConferÃ?Âªncia: `python3 -I garimpo_confere.py Task_Gifts_V2 origin/main`.

## NÃ?Âºmeros de antes (2026-12-30, `origin/main` = `98407db7c`)

| Fonte | O que varre | Itens |
|---|---|---|
| F1 | entregas fechadas sem juntar (PR fechadas e ramos de resgate) | 16 PRs + 14 refs `refs/garimpo/*` |
| F2 | refs fora da main (autosave, bundles, archive, dangling) | 13 autosave + 1.179 commits inalcanÃ?Â§Ã?Â¡veis |
| F3 | arquivos apagados na histÃ?Â³ria inteira e ausentes hoje | 68 arquivos |
| F4 | desligado: testes pulados, rotinas pausadas, TODOs | 3 arquivos com skip + 10 com TODO |
| F5 | banco: RPC/tabela sem consumidor e migration fora da main | 188 RPCs, 185 tabelas, 421 migrations |
| F6 | planejado: `docs/pendencias`, `docs/estado` | 25 + 13 documentos |

Vereditos: **A** jÃ?Â¡ estÃ?Â¡ na main (prova por hash) Ã?Â· **B** melhoria real ainda nÃ?Â£o absorvida Ã?Â·
**C** trabalho de outro agente perdido ou incompleto, precisa terminar Ã?Â· **D** redundante/obsoleto Ã?Â·
**E** retirada de propÃ?Â³sito, com substituto.

## F1 Ã¢â?¬â? Entregas fechadas sem juntar

Prova: `git rev-parse <ref>:<arquivo>` comparado com `origin/main:<arquivo>`; migrations comparadas
por conteÃ?Âºdo, nÃ?Â£o por nome.

| Item | Origem | O que fazia | Veredito | EvidÃ?Âªncia | Destino |
|---|---|---|---|---|---|
| G001 | PR #1100 | Atualiza `graphify-out/graph.json` e manifesto | **A** | sÃ?Â³ arquivos existentes na main, conteÃ?Âºdo de relatÃ?Â³rio | arquivar a ref |
| G002 | PR #1141 | ExclusÃ?Â£o lÃ?Â³gica com trilha e restauraÃ?Â§Ã?Â£o | **A** | entrou pela #1208; `src/test/Ã¢â?¬Â¦exclusao-logica` da main Ã?Â© posterior | arquivar a ref |
| G003 | PR #1179 | Tabelas no componente Ã?Âºnico, `Progress` na meta, vÃ?Â­rgula decimal | **A** | as 4 telas jÃ?Â¡ importam `@/components/ui/table` e `GoalCard` jÃ?Â¡ usa `<Progress>` | nada a fazer |
| G004 | PR #1181 | Certificado, combo, 2FA, loja, missÃ?Â£o e elogio no servidor | **A** | `20261301100000_certificado_pelo_servidor.sql` Ã?Â© idÃ?Âªntica em conteÃ?Âºdo Ã?Â  `20261301400000` da main | nada a fazer |
| G005 | PR #1190 | Bumps do dependabot (15) | **B** | `@sentry/react`, `supabase-js`, `dompurify`, `lucide-react`, `react-resizable-panels`, `storybook`, `vite` acima da main | atualizar em lote prÃ?Â³prio, um a um |
| G006 | PR #1200 | Publica as seis migrations presas na fila | **A** | as 6 migrations estÃ?Â£o na main com o mesmo conteÃ?Âºdo da #1215 | nada a fazer |
| G007 | PR #1212 | Banco 1181 + `Profile`/`MyTitlesCard`/`useShop` | **A** | os 3 componentes sÃ?Â£o idÃ?Âªnticos Ã?Â  main e as 6 migrations jÃ?Â¡ entraram | nada a fazer |
| G008 | PR #1213 | 12 `scripts/db-tests/*` + rebase | **A** | os 12 scripts estÃ?Â£o na main; o `useShop.ts` da main Ã?Â© a versÃ?Â£o posterior (tradutor) | nada a fazer |
| G009 | PR #1214 | Registros excluÃ?Â­dos | **A** | `RegistrosExcluidos.tsx`, service, teste e migration idÃ?Âªnticos Ã?Â  main | arquivar a ref |
| G010 | PR #1215 | Mesma carga de migrations da #1200 | **A** | conteÃ?Âºdo igual Ã?Â  main pela #1200 | nada a fazer |
| G011 | PR #1216 | Vercel sem prÃ?Â©via | **A** | `deploymentEnabled` jÃ?Â¡ estÃ?Â¡ no `vercel.json` da main | nada a fazer |
| G012 | PR #1217 | Fila de CI sem prÃ?Â©via | **A** | mesmos workflows da main | nada a fazer |
| G013 | PR #1228 | Pausa das rotinas de expurgo | **D** | `20261300800000_pausa_rotinas_de_expurgo.sql` idÃ?Âªntica byte a byte Ã?Â  da main (veio da #1080) | nada a fazer |
| G014 | PR #1242 | Registro permanente de liberaÃ?Â§Ã?Âµes de banco | **C** | o ramo `claude/feat-registro-liberacoes-291229-1440` e a tela existiam, mas sem rollback prÃ?Â³prio e sem PR | entregue na PR #1263 |
| G015 | PR #1255 | Prova da porta 360 pelo caminho do consumidor | **A** | conteÃ?Âºdo jÃ?Â¡ na main pela #1260; PR fechada com a tag `arquivo/20261230/pr-1255` | nada a fazer |
| G016 | PR #1262 | CÃ?Â³pias dos desfazer do lote E338/E513 | **D** | os 3 arquivos entraram pelas #1257/#1258/#1259 com o mesmo conteÃ?Âºdo do commit `7dd2a0b49`; PR fechada com a tag `arquivo/20261230/pr-1262` | nada a fazer |

## F2 Ã¢â?¬â? Refs fora da main

| Item | Origem | O que fazia | Veredito | EvidÃ?Âªncia | Destino |
|---|---|---|---|---|---|
| G020 | `refs/autosave/claude/feat-selos-colaborador-261229-0730` (`90e06fc80`) | `ColecaoDeSelos.tsx` (134 linhas) para o colaborador, `Achievements.tsx` renderizando a coleÃ?Â§Ã?Â£o e migration `20261301000000_catalogo_de_selos_e_entrega_de_titulos.sql` (catÃ?Â¡logo inicial + concessÃ?Â£o automÃ?Â¡tica de tÃ?Â­tulos por nÃ?Â­vel/conquista/compra) | **C** | `git rev-parse 90e06fc80:src/components/gamification/ColecaoDeSelos.tsx` existe; `origin/main:` do mesmo caminho: **AUSENTE**. `custom_badges`/`custom_titles`/`user_titles` estÃ?Â£o na lista de tabelas sem tela nem concessÃ?Â£o em `docs/pendencias/15-backend-sem-ui.md` | reconstruir na main: os hooks `useGamificationAppearance`/`useMyTitles` e o serviÃ?Â§o jÃ?Â¡ existem e batem com o componente |
| G021 | 11 refs `refs/autosave/detached-*` (2026-12-14 a 2026-12-24) | Estados automÃ?Â¡ticos de working tree | **A** | zero arquivos novos; os 55 arquivos diferentes sÃ?Â£o cÃ?Â³pias antigas de arquivos que a main alterou depois (ex.: `src/components/ui/button.tsx` na main em 2026-12-26) | nada a fazer |
| G022 | `refs/autosave/minhas-tarefas-kit` | Estado automÃ?Â¡tico | **A** | zero arquivos novos, zero diferenÃ?Â§a de conteÃ?Âºdo | nada a fazer |
| G023 | 22 ramos `resgate/*` (removidos do remoto; ainda em reflog/bundle) | Ramos de resgate dos dias 25 a 29 | **A** | cada um corresponde a uma PR jÃ?Â¡ mergeada (`refs/pull/<N>/head`); commit "resgate:" jÃ?Â¡ na main | nada a fazer |
| G024 | 1.179 commits inalcanÃ?Â§Ã?Â¡veis | Trabalho que saiu de todos os ramos | **C** | ver G030 a G034; 24 tÃ?Âªm arquivo inexistente na main | ver abaixo |
| G025 | `refs/arquivo/Ã¢â?¬Â¦pull/<N>/head` (174 refs) | Espelho de PRs de um bundle antigo | **D** | espelho redundante das PRs jÃ?Â¡ decididas | manter como arquivo |
| G030 | dangling `987ff851c` | E456: carga de pesos, bÃ?Â´nus com teto e estorno (3 migrations, 607 linhas) | **C** | sÃ?Â³ existe como inalcanÃ?Â§Ã?Â¡vel; **nÃ?Â£o estÃ?Â¡ em nenhum ramo remoto**; a E456 chegou Ã?Â  main sÃ?Â³ pelo #1254, restrito a peso inicial | conferir antes de qualquer poda |
| G031 | dangling `b9c7882a4` | Selos: admin define nÃ?Â­vel e conquistas | **C** | arquivo inexistente na main | mesma frente do G020 |
| G032 | dangling `abbee9848`, `cd2fb2ed1`, `038883bfd` | E338: chave da porta 360 (versÃ?Âµes anteriores) | **A** | substituÃ?Â­dos pelo que entrou na #1257 | nada a fazer |
| G033 | dangling `e0dddd7bb`, `61ed03c22` | `certificateUrl.ts` + `semExportacao.test.ts` | **C** | arquivos inexistentes na main; teste da ordem de tirar exportaÃ?Â§Ã?Â£o | avaliar |
| G034 | dangling `2ed7cb5`, `a27da6b`, `8d46bac`, `59831f5`, `2f500f2`, `6c282f1`, `5147e52`, `ce14a6b`, `2d0ba3f` | Voltar mobile, nÃ?Âºmeros pt-BR, defasagem, docs de resgate, `.husky/_` | **A**/**D** | conteÃ?Âºdo jÃ?Â¡ na main pelas #333/#634 e outras; `.husky/_` Ã?Â© lixo de hook | nada a fazer |


## F3 Ã¢â?¬â? Arquivos apagados na histÃ?Â³ria inteira e ausentes hoje

Prova: `git log origin/main --diff-filter=D --name-only` cruzado com `git ls-tree -r origin/main`
(68 arquivos, sem `.snap`, `.lock` e `types.ts`). Cada bloco Ã?Â© um commit de retirada, com os
arquivos que ele levou embora. Nenhum tinha substituto ausente.

| Item | Commit | O que apagou | Veredito | EvidÃ?Âªncia | Destino |
|---|---|---|---|---|---|
| G100 | `e1b0f368d` (#54) | 17 edge functions + `_shared/contracts/migrate-helper.ts` | **E** | mensagem do commit: sem chamador real medido em produÃ?Â§Ã?Â£o; `external-db-bridge` era bypass de RLS via service-role; `bitrix24-*` sem autenticaÃ?Â§Ã?Â£o; stubs `send-email-*`; `weekly-league-processing` lia `league_members` inexistente; os cron de limpeza chamam a **funÃ?Â§Ã?Â£o SQL**, nÃ?Â£o a edge (`20261228120000` linha 126). Nenhum nome citado na main, exceto `external-api-keys` (nome de query, nÃ?Â£o de funÃ?Â§Ã?Â£o) e `verify-geo` (comentÃ?Â¡rio em `edgeAvailability.ts`) | nada a fazer |
| G101 | `9774315c0` (#1256) | 8 arquivos de exportaÃ?Â§Ã?Â£o em PDF/CSV + testes | **E** | ordem do dono de tirar exportaÃ?Â§Ã?Â£o do sistema | nada a fazer |
| G102 | `11873dea2` (#1249) | `csvExport.ts`, `exportReports.ts` + testes | **E** | mesma ordem | nada a fazer |
| G103 | `9e2e819c7` (#897) | 7 Ã?Â³rfÃ?Â£os shadcn (`sidebar`, `carousel`, `context-menu`, `menubar`, `navigation-menu`, `hover-card`, `aspect-ratio`) | **E** | nenhum era importado | nada a fazer |
| G104 | `242c3a2f6` (#589) | 5 componentes duplicados sem uso | **E** | duplicata de componente vivo | nada a fazer |
| G105 | `6f81dc52a` (#1172) | `AnimatedCoinsIndicator`, `AnimatedFireIndicator`, `AnimatedLevelIndicator` | **E** | restam `AnimatedTrophyIndicator`, `AnimatedXPParticles`, `ComboExplosion`, `MiniConfetti`, `WeeklyChallengeVictory` | nada a fazer |
| G106 | `eac3c2c01` (#1139) | `daily-challenges.tsx`, `micro-quest-card.tsx`, `toast.tsx` | **E** | E183 + Sonner | nada a fazer |
| G107 | `df2375aa7` | `migrate-helper` (edge + contrato) | **E** | funÃ?Â§Ã?Â£o de migraÃ?Â§Ã?Â£o manual substituÃ?Â­da pelo `db-migrate.yml` | nada a fazer |
| G108 | `d558ca391` (#398) | `DesktopBackButton`, `MobileBackButton` | **E** | um Ã?Âºnico Voltar no app | nada a fazer |
| G109 | `a18b67fa0` (#127) | `CheckinDetailDialog`, `useLeaderboard` | **E** | duplicatas comprovadas | nada a fazer |
| G110 | `6b486013e` (#392) | `use-toast.ts` (2 caminhos) | **E** | toast Ã?Âºnico do Sonner | nada a fazer |
| G111 | `495151727` (#1118) | 2 stories de `design-system` | **E** | consolidaÃ?Â§Ã?Â£o em Foundations | nada a fazer |
| G112 | `1529fc9ff` (#676) | `DashboardTabs`, `ActivityItem` | **E** | tela de dashboard reescrita | nada a fazer |
| G113 | `fe235c637` (#524) | `RateLimitDashboard.tsx` | **E** | mensagem do commit: subconjunto da Central de seguranÃ?Â§a | nada a fazer |
| G114 | `f88978d0b` (#1208) | `notificacoesDesfazer.test.tsx` | **E** | substituÃ?Â­do pela suÃ?Â­te de exclusÃ?Â£o lÃ?Â³gica | nada a fazer |
| G115 | `f55c5db3c` (#131) | `feedback360Service.ts` | **E** | duplicata morta; o 360 roda em `/feedback` | nada a fazer |
| G116 | `b1e3f3b9e` (#378) | `PageTransition` duplicado | **E** | etapa 72 | nada a fazer |
| G117 | `96c33826a` (#138) | `20261123000001_create_acknowledge_security_digest.sql` | **E** | rascunho obsoleto que quebrava o Preview com 42601 | nada a fazer |
| G118 | `30c494a61` (#704) | `usePullToRefresh` | **E** | View Transitions substituiu | nada a fazer |

## F4 Ã¢â?¬â? Desligado: teste pulado, rotina pausada, TODO

| Item | Origem | O que fazia | Veredito | EvidÃ?Âªncia | Destino |
|---|---|---|---|---|---|
| G200 | `src/test/proximoPassoVerdadeiro.test.tsx:80` | `it.skip("postmortems vazio aponta para onde um postmortem de fato nasce")` | **C** | comentÃ?Â¡rio "PENDENTE: Postmortems.tsx estÃ?Â¡ numa PR aberta"; a main agora tem `Postmortems.tsx` com o texto de violaÃ?Â§Ã?Â£o de SLA (linha 454) e a tela lÃ?Âª `/admin/executive-report` (linha 988) Ã¢â?¬â? a condiÃ?Â§Ã?Â£o venceu, o teste continua desligado e o caminho do estado vazio nunca Ã?Â© verificado | religar o teste nesta mesma frente |
| G201 | `src/test/rls.test.ts:57`, `src/test/rpcAccess.test.ts:46` | `describe.skip` condicional a `hasEnv` | **E** | sem credencial no CI por desenho | nada a fazer |
| G202 | `docs/pendencias/*` Ã¢â?¬â? pausas e jobs desligados | expurgo pausado, jobs com `cron.unschedule` | **D** | decisÃ?Â£o registrada em `20261300800000_pausa_rotinas_de_expurgo.sql` | nada a fazer |
| G203 | `useDuels.ts`, `erroDeMutation.ts`, `goalBetSearch.ts`, `sentryPrivacidade.ts`, `wagerMonthlyExposure.ts`, `duelsService.ts`, `storybookAutodocs.test.ts` | 10 arquivos com TODO/FIXME pontual | **B** | TODOs de baixo valor, sem funcionalidade pendente | triagem futura |


## F5 Ã¢â?¬â? Banco: sem consumidor e fora da main

| Item | Origem | O que fazia | Veredito | EvidÃ?Âªncia | Destino |
|---|---|---|---|---|---|
| G300 | 188 `rpc(...)` chamados em `src/**` | funÃ?Â§Ã?Âµes de banco usadas pela tela | **A** | 188 de 188 existem como `CREATE [OR REPLACE] FUNCTION` nas migrations (407 nomes declarados); zero chamada Ã?Â³rfÃ?Â£. O relatÃ?Â³rio antigo de "13 RPCs Ã?Â³rfÃ?Â£s" era falso positivo do padrÃ?Â£o de busca (`CREATE FUNCTION` sem `OR REPLACE`) | nada a fazer |
| G301 | 185 `from("...")` em `src/**` | tabelas usadas pela tela | **A** | 183 declaradas por `CREATE TABLE`; as 2 restantes sÃ?Â£o `profiles_public` (definida em `20260711192623`) e `demographic_values_panel` (`20261229010000`), ambas criadas por outro caminho de DDL | nada a fazer |
| G302 | 421 migrations em `supabase/migrations` | fila de migrations | **A** | Ã?Âºltima execuÃ?Â§Ã?Â£o do `db-migrate` (run 52798347673, commit `9774315c0`): "banco: 418 registros no ledger \| repo: 418 arquivos \| pendentes: 0". As 3 novas (`20261230124500`, `20261230132000`, `20261230140000`) entraram na main hoje pelas #1258/#1259/#1257 e sÃ?Â£o aplicadas no prÃ?Â³ximo `apply` | aplicar pela marca jÃ?Â¡ dada |
| G303 | 3 migrations locais fora do remoto | `20261230124500_e513_horas_de_treino_reais.sql`, `20261230132000_e513_relatorio_sem_formula.sql`, `20261230140000_gestao_chaves_indicadores_360.sql` | **A** | `git diff origin/main main -- supabase/migrations` mostra os 3 como removidos do clone local porque **jÃ?Â¡ estÃ?Â£o no remoto** pelas #1258/#1259/#1257 | atualizar o clone local |
| G304 | `supabase/rollbacks/` | rollback de cada migration nova | **C** | o lote E338/E513 nasceu sem par `.down.sql`; os 3 foram entregues pelas #1257/#1258/#1259 e o registro de liberaÃ?Â§Ã?Âµes ganhou o dele na #1263 | nada a fazer |

## F6 Ã¢â?¬â? Planejado e nunca ligado

| Item | Origem | O que fazia | Veredito | EvidÃ?Âªncia | Destino |
|---|---|---|---|---|---|
| G400 | `docs/pendencias/15-backend-sem-ui.md` | 17 tabelas sem tela em 2026-12-13 | **C** | hoje `notification_templates`, `opinion_tags` e `geo_blocking_rules` (`GeoBlockingManager.tsx`/`IpAccessGuard.tsx`) tÃ?Âªm caminho; `custom_badges`/`custom_titles`/`user_titles` tÃ?Âªm serviÃ?Â§o mas **nenhuma tela de colaborador** (ver G020); `department_rankings` Ã?Â© lida por `DepartmentRankings.tsx`/`missionsService`; seguem sem ligaÃ?Â§Ã?Â£o: `entity_versions`, `feedback_questions`/`feedback_evaluations`/`feedback_results`, `position_competencies`, `user_competency_assessments`, `user_permission_groups` | G020 entrega os selos; o resto depende de decisÃ?Â£o de negÃ?Â³cio |
| G401 | `docs/pendencias/16-ligas-e-rankings-legiveis-por-visitante.md` | liga e ranking legÃ?Â­veis por visitante | **B** | documento de 2026-12-13 pedindo RLS; nÃ?Â£o hÃ?Â¡ migration de correÃ?Â§Ã?Â£o citada | conferir RLS viva antes de mexer |
| G402 | `docs/pendencias/10-2fa-sem-enforcement-no-servidor.md` | 2FA sÃ?Â³ no cliente | **B** | a #1181 levava o enforcement para o servidor, mas nÃ?Â£o entrou; conferir se o #1181 era a fonte | reavaliar com G004 |
| G403 | `docs/pendencias/05-lockfiles-triplos-package-manager.md` | 3 lockfiles | **A** | `f34642c91` removeu o `package-lock.json` e declarou `packageManager` (bun); a main sÃ?Â³ tem `bun.lock` | nada a fazer |
| G404 | `docs/pendencias/11-duelo-semanal-sem-apuracao.md` | duelo semanal sem apuraÃ?Â§Ã?Â£o | **A** | cron job 69 rodou em produÃ?Â§Ã?Â£o, 4 duelos apurados com prÃ?Âªmio creditado em `economy_grants`, pagamento duplo impossÃ?Â­vel por constraint | nada a fazer |
| G405 | `docs/pendencias/06-secret-edge-allowlist-ausente.md` | `VITE_DEPLOYED_EDGE_FUNCTIONS` | **B** | `edgeAvailability.ts` documenta a variÃ?Â¡vel; nÃ?Â£o hÃ?Â¡ valor versionado (correto) | conferir no projeto Supabase |
| G406 | `docs/estado/*` (13 documentos) | mapa do sistema | **A** | sÃ?Â£o leitura de estado, nÃ?Â£o trabalho pendente | nada a fazer |
| G407 | `docs/pendencias/14-auditoria-prs-fechadas-sem-merge.md` | auditoria anterior das PRs fechadas | **D** | substituÃ?Â­da por F1 deste inventÃ?Â¡rio | nada a fazer |

## O que precisa de decisÃ?Â£o (nÃ?Â£o Ã?Â© cÃ?Â³digo)

1. **Selos e tÃ?Â­tulos do colaborador (G020/G031/G400)** Ã¢â?¬â? o catÃ?Â¡logo inicial proposto cria 7 selos e 5 tÃ?Â­tulos com XP e moedas. Isso define recompensa na economia real. Entregar como estÃ?Â¡, ou o dono escolhe os nomes e valores antes?
2. **E456 pesos e estorno (G030)** Ã¢â?¬â? a main tem sÃ?Â³ o peso inicial (#1254). A carga de pesos, o bÃ?Â´nus com teto e o estorno existem apenas num commit inalcanÃ?Â§Ã?Â¡vel. Reconstruir? Isso mexe em apuraÃ?Â§Ã?Â£o de XP.
3. **Feedback 360 e competÃ?Âªncias (G400)** Ã¢â?¬â? 5 tabelas vazias esperando catÃ?Â¡logo de negÃ?Â³cio, nÃ?Â£o tela.

