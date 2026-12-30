# InventÃƒÂ¡rio do garimpo Ã¢â‚¬â€ Task_Gifts_V2

Leitura pura do repositÃƒÂ³rio para achar trabalho que outro agente deixou: feito e nÃƒÂ£o juntado,
feito pela metade, planejado e nunca ligado, ou apagado sem substituto. Nada aqui foi aplicado;
nada foi apagado. Cada linha tem veredito e a prova que o sustenta.

MÃƒÂ©todo obrigatÃƒÂ³rio: `~/projetos/_docs/ECOSSISTEMA-COORDENACAO/PLANO-MESTRE/GARIMPO.md`.
ConferÃƒÂªncia: `python3 -I garimpo_confere.py Task_Gifts_V2 origin/main`.

## NÃƒÂºmeros de antes (2026-12-30, `origin/main` = `98407db7c`)

| Fonte | O que varre | Itens |
|---|---|---|
| F1 | entregas fechadas sem juntar (PR fechadas e ramos de resgate) | 16 PRs + 14 refs `refs/garimpo/*` |
| F2 | refs fora da main (autosave, bundles, archive, dangling) | 13 autosave + 1.179 commits inalcanÃƒÂ§ÃƒÂ¡veis |
| F3 | arquivos apagados na histÃƒÂ³ria inteira e ausentes hoje | 68 arquivos |
| F4 | desligado: testes pulados, rotinas pausadas, TODOs | 3 arquivos com skip + 10 com TODO |
| F5 | banco: RPC/tabela sem consumidor e migration fora da main | 188 RPCs, 185 tabelas, 421 migrations |
| F6 | planejado: `docs/pendencias`, `docs/estado` | 25 + 13 documentos |

Vereditos: **A** jÃƒÂ¡ estÃƒÂ¡ na main (prova por hash) Ã‚Â· **B** melhoria real ainda nÃƒÂ£o absorvida Ã‚Â·
**C** trabalho de outro agente perdido ou incompleto, precisa terminar Ã‚Â· **D** redundante/obsoleto Ã‚Â·
**E** retirada de propÃƒÂ³sito, com substituto.

## F1 Ã¢â‚¬â€ Entregas fechadas sem juntar

Prova: `git rev-parse <ref>:<arquivo>` comparado com `origin/main:<arquivo>`; migrations comparadas
por conteÃƒÂºdo, nÃƒÂ£o por nome.

| Item | Origem | O que fazia | Veredito | EvidÃƒÂªncia | Destino |
|---|---|---|---|---|---|
| G001 | PR #1100 | Atualiza `graphify-out/graph.json` e manifesto | **A** | sÃƒÂ³ arquivos existentes na main, conteÃƒÂºdo de relatÃƒÂ³rio | arquivar a ref |
| G002 | PR #1141 | ExclusÃƒÂ£o lÃƒÂ³gica com trilha e restauraÃƒÂ§ÃƒÂ£o | **A** | entrou pela #1208; `src/test/Ã¢â‚¬Â¦exclusao-logica` da main ÃƒÂ© posterior | arquivar a ref |
| G003 | PR #1179 | Tabelas no componente ÃƒÂºnico, `Progress` na meta, vÃƒÂ­rgula decimal | **A** | as 4 telas jÃƒÂ¡ importam `@/components/ui/table` e `GoalCard` jÃƒÂ¡ usa `<Progress>` | nada a fazer |
| G004 | PR #1181 | Certificado, combo, 2FA, loja, missÃƒÂ£o e elogio no servidor | **A** | `20261301100000_certificado_pelo_servidor.sql` ÃƒÂ© idÃƒÂªntica em conteÃƒÂºdo ÃƒÂ  `20261301400000` da main | nada a fazer |
| G005 | PR #1190 | Bumps do dependabot (15) | **B** | `@sentry/react`, `supabase-js`, `dompurify`, `lucide-react`, `react-resizable-panels`, `storybook`, `vite` acima da main | atualizar em lote prÃƒÂ³prio, um a um |
| G006 | PR #1200 | Publica as seis migrations presas na fila | **A** | as 6 migrations estÃƒÂ£o na main com o mesmo conteÃƒÂºdo da #1215 | nada a fazer |
| G007 | PR #1212 | Banco 1181 + `Profile`/`MyTitlesCard`/`useShop` | **A** | os 3 componentes sÃƒÂ£o idÃƒÂªnticos ÃƒÂ  main e as 6 migrations jÃƒÂ¡ entraram | nada a fazer |
| G008 | PR #1213 | 12 `scripts/db-tests/*` + rebase | **A** | os 12 scripts estÃƒÂ£o na main; o `useShop.ts` da main ÃƒÂ© a versÃƒÂ£o posterior (tradutor) | nada a fazer |
| G009 | PR #1214 | Registros excluÃƒÂ­dos | **A** | `RegistrosExcluidos.tsx`, service, teste e migration idÃƒÂªnticos ÃƒÂ  main | arquivar a ref |
| G010 | PR #1215 | Mesma carga de migrations da #1200 | **A** | conteÃƒÂºdo igual ÃƒÂ  main pela #1200 | nada a fazer |
| G011 | PR #1216 | Vercel sem prÃƒÂ©via | **A** | `deploymentEnabled` jÃƒÂ¡ estÃƒÂ¡ no `vercel.json` da main | nada a fazer |
| G012 | PR #1217 | Fila de CI sem prÃƒÂ©via | **A** | mesmos workflows da main | nada a fazer |
| G013 | PR #1228 | Pausa das rotinas de expurgo | **D** | `20261300800000_pausa_rotinas_de_expurgo.sql` idÃƒÂªntica byte a byte ÃƒÂ  da main (veio da #1080) | nada a fazer |
| G014 | PR #1242 | Registro permanente de liberaÃƒÂ§ÃƒÂµes de banco | **C** | o ramo `claude/feat-registro-liberacoes-291229-1440` e a tela existiam, mas sem rollback prÃƒÂ³prio e sem PR | entregue na PR #1263 |
| G015 | PR #1255 | Prova da porta 360 pelo caminho do consumidor | **A** | conteÃƒÂºdo jÃƒÂ¡ na main pela #1260; PR fechada com a tag `arquivo/20261230/pr-1255` | nada a fazer |
| G016 | PR #1262 | CÃƒÂ³pias dos desfazer do lote E338/E513 | **D** | os 3 arquivos entraram pelas #1257/#1258/#1259 com o mesmo conteÃƒÂºdo do commit `7dd2a0b49`; PR fechada com a tag `arquivo/20261230/pr-1262` | nada a fazer |

## F2 Ã¢â‚¬â€ Refs fora da main

| Item | Origem | O que fazia | Veredito | EvidÃƒÂªncia | Destino |
|---|---|---|---|---|---|
| G020 | `refs/autosave/claude/feat-selos-colaborador-261229-0730` (`90e06fc80`) | `ColecaoDeSelos.tsx` (134 linhas) para o colaborador, `Achievements.tsx` renderizando a coleÃƒÂ§ÃƒÂ£o e migration `20261301000000_catalogo_de_selos_e_entrega_de_titulos.sql` (catÃƒÂ¡logo inicial + concessÃƒÂ£o automÃƒÂ¡tica de tÃƒÂ­tulos por nÃƒÂ­vel/conquista/compra) | **C** | `git rev-parse 90e06fc80:src/components/gamification/ColecaoDeSelos.tsx` existe; `origin/main:` do mesmo caminho: **AUSENTE**. `custom_badges`/`custom_titles`/`user_titles` estÃƒÂ£o na lista de tabelas sem tela nem concessÃƒÂ£o em `docs/pendencias/15-backend-sem-ui.md` | reconstruir na main: os hooks `useGamificationAppearance`/`useMyTitles` e o serviÃƒÂ§o jÃƒÂ¡ existem e batem com o componente |
| G021 | 11 refs `refs/autosave/detached-*` (2026-12-14 a 2026-12-24) | Estados automÃƒÂ¡ticos de working tree | **A** | zero arquivos novos; os 55 arquivos diferentes sÃƒÂ£o cÃƒÂ³pias antigas de arquivos que a main alterou depois (ex.: `src/components/ui/button.tsx` na main em 2026-12-26) | nada a fazer |
| G022 | `refs/autosave/minhas-tarefas-kit` | Estado automÃƒÂ¡tico | **A** | zero arquivos novos, zero diferenÃƒÂ§a de conteÃƒÂºdo | nada a fazer |
| G023 | 22 ramos `resgate/*` (removidos do remoto; ainda em reflog/bundle) | Ramos de resgate dos dias 25 a 29 | **A** | cada um corresponde a uma PR jÃƒÂ¡ mergeada (`refs/pull/<N>/head`); commit "resgate:" jÃƒÂ¡ na main | nada a fazer |
| G024 | 1.179 commits inalcanÃƒÂ§ÃƒÂ¡veis | Trabalho que saiu de todos os ramos | **C** | ver G030 a G034; 24 tÃƒÂªm arquivo inexistente na main | ver abaixo |
| G025 | `refs/arquivo/Ã¢â‚¬Â¦pull/<N>/head` (174 refs) | Espelho de PRs de um bundle antigo | **D** | espelho redundante das PRs jÃƒÂ¡ decididas | manter como arquivo |
| G030 | dangling `987ff851c` | E456: carga de pesos, bÃƒÂ´nus com teto e estorno (3 migrations, 607 linhas) | **C** | sÃƒÂ³ existe como inalcanÃƒÂ§ÃƒÂ¡vel; **nÃƒÂ£o estÃƒÂ¡ em nenhum ramo remoto**; a E456 chegou ÃƒÂ  main sÃƒÂ³ pelo #1254, restrito a peso inicial | conferir antes de qualquer poda |
| G031 | dangling `b9c7882a4` | Selos: admin define nÃƒÂ­vel e conquistas | **C** | arquivo inexistente na main | mesma frente do G020 |
| G032 | dangling `abbee9848`, `cd2fb2ed1`, `038883bfd` | E338: chave da porta 360 (versÃƒÂµes anteriores) | **A** | substituÃƒÂ­dos pelo que entrou na #1257 | nada a fazer |
| G033 | dangling `e0dddd7bb`, `61ed03c22` | `certificateUrl.ts` + `semExportacao.test.ts` | **C** | arquivos inexistentes na main; teste da ordem de tirar exportaÃƒÂ§ÃƒÂ£o | avaliar |
| G034 | dangling `2ed7cb5`, `a27da6b`, `8d46bac`, `59831f5`, `2f500f2`, `6c282f1`, `5147e52`, `ce14a6b`, `2d0ba3f` | Voltar mobile, nÃƒÂºmeros pt-BR, defasagem, docs de resgate, `.husky/_` | **A**/**D** | conteÃƒÂºdo jÃƒÂ¡ na main pelas #333/#634 e outras; `.husky/_` ÃƒÂ© lixo de hook | nada a fazer |


## F3 Ã¢â‚¬â€ Arquivos apagados na histÃƒÂ³ria inteira e ausentes hoje

Prova: `git log origin/main --diff-filter=D --name-only` cruzado com `git ls-tree -r origin/main`
(68 arquivos, sem `.snap`, `.lock` e `types.ts`). Cada bloco ÃƒÂ© um commit de retirada, com os
arquivos que ele levou embora. Nenhum tinha substituto ausente.

| Item | Commit | O que apagou | Veredito | EvidÃƒÂªncia | Destino |
|---|---|---|---|---|---|
| G100 | `e1b0f368d` (#54) | 17 edge functions + `_shared/contracts/migrate-helper.ts` | **E** | mensagem do commit: sem chamador real medido em produÃƒÂ§ÃƒÂ£o; `external-db-bridge` era bypass de RLS via service-role; `bitrix24-*` sem autenticaÃƒÂ§ÃƒÂ£o; stubs `send-email-*`; `weekly-league-processing` lia `league_members` inexistente; os cron de limpeza chamam a **funÃƒÂ§ÃƒÂ£o SQL**, nÃƒÂ£o a edge (`20261228120000` linha 126). Nenhum nome citado na main, exceto `external-api-keys` (nome de query, nÃƒÂ£o de funÃƒÂ§ÃƒÂ£o) e `verify-geo` (comentÃƒÂ¡rio em `edgeAvailability.ts`) | nada a fazer |
| G101 | `9774315c0` (#1256) | 8 arquivos de exportaÃƒÂ§ÃƒÂ£o em PDF/CSV + testes | **E** | ordem do dono de tirar exportaÃƒÂ§ÃƒÂ£o do sistema | nada a fazer |
| G102 | `11873dea2` (#1249) | `csvExport.ts`, `exportReports.ts` + testes | **E** | mesma ordem | nada a fazer |
| G103 | `9e2e819c7` (#897) | 7 ÃƒÂ³rfÃƒÂ£os shadcn (`sidebar`, `carousel`, `context-menu`, `menubar`, `navigation-menu`, `hover-card`, `aspect-ratio`) | **E** | nenhum era importado | nada a fazer |
| G104 | `242c3a2f6` (#589) | 5 componentes duplicados sem uso | **E** | duplicata de componente vivo | nada a fazer |
| G105 | `6f81dc52a` (#1172) | `AnimatedCoinsIndicator`, `AnimatedFireIndicator`, `AnimatedLevelIndicator` | **E** | restam `AnimatedTrophyIndicator`, `AnimatedXPParticles`, `ComboExplosion`, `MiniConfetti`, `WeeklyChallengeVictory` | nada a fazer |
| G106 | `eac3c2c01` (#1139) | `daily-challenges.tsx`, `micro-quest-card.tsx`, `toast.tsx` | **E** | E183 + Sonner | nada a fazer |
| G107 | `df2375aa7` | `migrate-helper` (edge + contrato) | **E** | funÃƒÂ§ÃƒÂ£o de migraÃƒÂ§ÃƒÂ£o manual substituÃƒÂ­da pelo `db-migrate.yml` | nada a fazer |
| G108 | `d558ca391` (#398) | `DesktopBackButton`, `MobileBackButton` | **E** | um ÃƒÂºnico Voltar no app | nada a fazer |
| G109 | `a18b67fa0` (#127) | `CheckinDetailDialog`, `useLeaderboard` | **E** | duplicatas comprovadas | nada a fazer |
| G110 | `6b486013e` (#392) | `use-toast.ts` (2 caminhos) | **E** | toast ÃƒÂºnico do Sonner | nada a fazer |
| G111 | `495151727` (#1118) | 2 stories de `design-system` | **E** | consolidaÃƒÂ§ÃƒÂ£o em Foundations | nada a fazer |
| G112 | `1529fc9ff` (#676) | `DashboardTabs`, `ActivityItem` | **E** | tela de dashboard reescrita | nada a fazer |
| G113 | `fe235c637` (#524) | `RateLimitDashboard.tsx` | **E** | mensagem do commit: subconjunto da Central de seguranÃƒÂ§a | nada a fazer |
| G114 | `f88978d0b` (#1208) | `notificacoesDesfazer.test.tsx` | **E** | substituÃƒÂ­do pela suÃƒÂ­te de exclusÃƒÂ£o lÃƒÂ³gica | nada a fazer |
| G115 | `f55c5db3c` (#131) | `feedback360Service.ts` | **E** | duplicata morta; o 360 roda em `/feedback` | nada a fazer |
| G116 | `b1e3f3b9e` (#378) | `PageTransition` duplicado | **E** | etapa 72 | nada a fazer |
| G117 | `96c33826a` (#138) | `20261123000001_create_acknowledge_security_digest.sql` | **E** | rascunho obsoleto que quebrava o Preview com 42601 | nada a fazer |
| G118 | `30c494a61` (#704) | `usePullToRefresh` | **E** | View Transitions substituiu | nada a fazer |

## F4 Ã¢â‚¬â€ Desligado: teste pulado, rotina pausada, TODO

| Item | Origem | O que fazia | Veredito | EvidÃƒÂªncia | Destino |
|---|---|---|---|---|---|
| G200 | `src/test/proximoPassoVerdadeiro.test.tsx:80` | `it.skip("postmortems vazio aponta para onde um postmortem de fato nasce")` | **C** | comentÃƒÂ¡rio "PENDENTE: Postmortems.tsx estÃƒÂ¡ numa PR aberta"; a main agora tem `Postmortems.tsx` com o texto de violaÃƒÂ§ÃƒÂ£o de SLA (linha 454) e a tela lÃƒÂª `/admin/executive-report` (linha 988) Ã¢â‚¬â€ a condiÃƒÂ§ÃƒÂ£o venceu, o teste continua desligado e o caminho do estado vazio nunca ÃƒÂ© verificado | religar o teste nesta mesma frente |
| G201 | `src/test/rls.test.ts:57`, `src/test/rpcAccess.test.ts:46` | `describe.skip` condicional a `hasEnv` | **E** | sem credencial no CI por desenho | nada a fazer |
| G202 | `docs/pendencias/*` Ã¢â‚¬â€ pausas e jobs desligados | expurgo pausado, jobs com `cron.unschedule` | **D** | decisÃƒÂ£o registrada em `20261300800000_pausa_rotinas_de_expurgo.sql` | nada a fazer |
| G203 | `useDuels.ts`, `erroDeMutation.ts`, `goalBetSearch.ts`, `sentryPrivacidade.ts`, `wagerMonthlyExposure.ts`, `duelsService.ts`, `storybookAutodocs.test.ts` | 10 arquivos com TODO/FIXME pontual | **B** | TODOs de baixo valor, sem funcionalidade pendente | triagem futura |


## F5 Ã¢â‚¬â€ Banco: sem consumidor e fora da main

| Item | Origem | O que fazia | Veredito | EvidÃƒÂªncia | Destino |
|---|---|---|---|---|---|
| G300 | 188 `rpc(...)` chamados em `src/**` | funÃƒÂ§ÃƒÂµes de banco usadas pela tela | **A** | 188 de 188 existem como `CREATE [OR REPLACE] FUNCTION` nas migrations (407 nomes declarados); zero chamada ÃƒÂ³rfÃƒÂ£. O relatÃƒÂ³rio antigo de "13 RPCs ÃƒÂ³rfÃƒÂ£s" era falso positivo do padrÃƒÂ£o de busca (`CREATE FUNCTION` sem `OR REPLACE`) | nada a fazer |
| G301 | 185 `from("...")` em `src/**` | tabelas usadas pela tela | **A** | 183 declaradas por `CREATE TABLE`; as 2 restantes sÃƒÂ£o `profiles_public` (definida em `20260711192623`) e `demographic_values_panel` (`20261229010000`), ambas criadas por outro caminho de DDL | nada a fazer |
| G302 | 421 migrations em `supabase/migrations` | fila de migrations | **A** | ÃƒÂºltima execuÃƒÂ§ÃƒÂ£o do `db-migrate` (run 52798347673, commit `9774315c0`): "banco: 418 registros no ledger \| repo: 418 arquivos \| pendentes: 0". As 3 novas (`20261230124500`, `20261230132000`, `20261230140000`) entraram na main hoje pelas #1258/#1259/#1257 e sÃƒÂ£o aplicadas no prÃƒÂ³ximo `apply` | aplicar pela marca jÃƒÂ¡ dada |
| G303 | 3 migrations locais fora do remoto | `20261230124500_e513_horas_de_treino_reais.sql`, `20261230132000_e513_relatorio_sem_formula.sql`, `20261230140000_gestao_chaves_indicadores_360.sql` | **A** | `git diff origin/main main -- supabase/migrations` mostra os 3 como removidos do clone local porque **jÃƒÂ¡ estÃƒÂ£o no remoto** pelas #1258/#1259/#1257 | atualizar o clone local |
| G304 | `supabase/rollbacks/` | rollback de cada migration nova | **C** | o lote E338/E513 nasceu sem par `.down.sql`; os 3 foram entregues pelas #1257/#1258/#1259 e o registro de liberaÃƒÂ§ÃƒÂµes ganhou o dele na #1263 | nada a fazer |

## F6 Ã¢â‚¬â€ Planejado e nunca ligado

| Item | Origem | O que fazia | Veredito | EvidÃƒÂªncia | Destino |
|---|---|---|---|---|---|
| G400 | `docs/pendencias/15-backend-sem-ui.md` | 17 tabelas sem tela em 2026-12-13 | **C** | hoje `notification_templates`, `opinion_tags` e `geo_blocking_rules` (`GeoBlockingManager.tsx`/`IpAccessGuard.tsx`) tÃƒÂªm caminho; `custom_badges`/`custom_titles`/`user_titles` tÃƒÂªm serviÃƒÂ§o mas **nenhuma tela de colaborador** (ver G020); `department_rankings` ÃƒÂ© lida por `DepartmentRankings.tsx`/`missionsService`; seguem sem ligaÃƒÂ§ÃƒÂ£o: `entity_versions`, `feedback_questions`/`feedback_evaluations`/`feedback_results`, `position_competencies`, `user_competency_assessments`, `user_permission_groups` | G020 entrega os selos; o resto depende de decisÃƒÂ£o de negÃƒÂ³cio |
| G401 | `docs/pendencias/16-ligas-e-rankings-legiveis-por-visitante.md` | liga e ranking legÃƒÂ­veis por visitante | **B** | documento de 2026-12-13 pedindo RLS; nÃƒÂ£o hÃƒÂ¡ migration de correÃƒÂ§ÃƒÂ£o citada | conferir RLS viva antes de mexer |
| G402 | `docs/pendencias/10-2fa-sem-enforcement-no-servidor.md` | 2FA sÃƒÂ³ no cliente | **B** | a #1181 levava o enforcement para o servidor, mas nÃƒÂ£o entrou; conferir se o #1181 era a fonte | reavaliar com G004 |
| G403 | `docs/pendencias/05-lockfiles-triplos-package-manager.md` | 3 lockfiles | **A** | `f34642c91` removeu o `package-lock.json` e declarou `packageManager` (bun); a main sÃƒÂ³ tem `bun.lock` | nada a fazer |
| G404 | `docs/pendencias/11-duelo-semanal-sem-apuracao.md` | duelo semanal sem apuraÃƒÂ§ÃƒÂ£o | **A** | cron job 69 rodou em produÃƒÂ§ÃƒÂ£o, 4 duelos apurados com prÃƒÂªmio creditado em `economy_grants`, pagamento duplo impossÃƒÂ­vel por constraint | nada a fazer |
| G405 | `docs/pendencias/06-secret-edge-allowlist-ausente.md` | `VITE_DEPLOYED_EDGE_FUNCTIONS` | **B** | `edgeAvailability.ts` documenta a variÃƒÂ¡vel; nÃƒÂ£o hÃƒÂ¡ valor versionado (correto) | conferir no projeto Supabase |
| G406 | `docs/estado/*` (13 documentos) | mapa do sistema | **A** | sÃƒÂ£o leitura de estado, nÃƒÂ£o trabalho pendente | nada a fazer |
| G407 | `docs/pendencias/14-auditoria-prs-fechadas-sem-merge.md` | auditoria anterior das PRs fechadas | **D** | substituÃƒÂ­da por F1 deste inventÃƒÂ¡rio | nada a fazer |

## O que precisa de decisÃƒÂ£o (nÃƒÂ£o ÃƒÂ© cÃƒÂ³digo)

1. **Selos e tÃƒÂ­tulos do colaborador (G020/G031/G400)** Ã¢â‚¬â€ o catÃƒÂ¡logo inicial proposto cria 7 selos e 5 tÃƒÂ­tulos com XP e moedas. Isso define recompensa na economia real. Entregar como estÃƒÂ¡, ou o dono escolhe os nomes e valores antes?
2. **E456 pesos e estorno (G030)** Ã¢â‚¬â€ a main tem sÃƒÂ³ o peso inicial (#1254). A carga de pesos, o bÃƒÂ´nus com teto e o estorno existem apenas num commit inalcanÃƒÂ§ÃƒÂ¡vel. Reconstruir? Isso mexe em apuraÃƒÂ§ÃƒÂ£o de XP.
3. **Feedback 360 e competÃƒÂªncias (G400)** Ã¢â‚¬â€ 5 tabelas vazias esperando catÃƒÂ¡logo de negÃƒÂ³cio, nÃƒÂ£o tela.

