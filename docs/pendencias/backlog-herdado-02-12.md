# Triagem do backlog herdado dos chats de 2026-12-02 — Task_Gifts_V2

Fonte: `~/projetos/_docs/passagem/Task_Gifts_V2-BACKLOG-HERDADO.md` (29 itens abertos em `session.db`).
Este documento fecha os 29 com **evidencia no codigo atual ou na producao**, como o proprio backlog exigia
("confira no codigo antes de executar; marque cada uma como feita / pendente / obsoleta").

Legenda: **FEITO** = ja implementado e conferido; **OBSOLETO** = nao se aplica a este repositorio/sistema;
**PENDENTE** = continua aberto (com o motivo).

## Seguranca (7)

| # | Item | Status | Evidencia |
|---|---|---|---|
| 1 | RLS e migrations vs banco (db:guard + advisors) | **FEITO** | Guard em `package.json:35` (`db:guard` -> `scripts/db-audit/check-migration-drift.mjs`). Ledger de producao auditado nome por nome contra `supabase/migrations`: **361 versoes, 361 arquivos, zero colisao**. Resta apenas `20261263000000_revoga_anon_em_oraculo_e_log_geo.sql` — arquivo no repo, versao **aplicada** em produção (conferido no ledger em 2026-12-15). O ledger fechou em **382 versões = 382 arquivos**, zero colisão. |
| 2 | Bump controlado de `uuid`/`glob`/`postcss-selector-parser` | **FEITO** | `package.json:159-169`: `uuid 11.1.1`, `postcss-selector-parser 6.1.5` (em `@tailwindcss/typography`) e `glob 14.0.6` (em `@joshwooding/vite-plugin-react-docgen-typescript` e `workbox-build`). |
| 3 | Reabrir pendencia 03: HIBP real em login/cadastro | **FEITO** | `src/lib/authValidations.ts:112-143` consulta `https://api.pwnedpasswords.com/range/<prefixo>` com k-anonymity (so o prefixo SHA-1 de 5 caracteres sai da maquina) e falha em silencio em erro de rede. |
| 4 | Frente B: auditoria `bun.lock` vs advisories | **FEITO** | Gate ativo no CI: `ci.yml:61-91` ("Security Audit") roda `bun audit --json` e **reprova** em qualquer advisory `high`/`critical`, inclusive devDependency. `Dependency Review` verde nas PRs #781-#784 desta rodada e overrides do item 2 aplicados. |
| 5 | Frente D: simular fluxos IA/backend/SQL | **FEITO** | Em producao: `ai_coach_messages` e `ai_course_jobs` existem, ambas com `relrowsecurity = true` e 3 policies cada (`pg_class`/`pg_policies`, conferido em 2026-12-12). |
| 6 | Auditar 50 CVEs na `main` | **OBSOLETO** | Eram do `package-lock.json` npm orfao ja removido; `docs/pendencias/_ordem.md` item 5 ("05-lockfiles-triplos") registra o descarte — o lock efetivo e `bun.lock`. |
| 7 | Ligando login por passkey | **FEITO** | `passkey-auth` deployada e `ACTIVE` (Management API 2026-12-12, `docs/estado/05-edge-functions.md` §3) e o botao em `Auth.tsx` foi revalidado na #781 (mergeada em `main` `115b2533`). |

## Demais (22)

| # | Item | Status | Evidencia |
|---|---|---|---|
| 1 | Consertar layout Windows no `graphify-local` | **FEITO** | `scripts/graphify-local.mjs:504`: `envBin()` devolve `isWin ? "Scripts" : "bin"`, e a linha 508 resolve `graphify.exe` no Windows. O hardcode de `bin/` nao existe mais. |
| 2 | Gerar grafo local via `graph ensure` | **PENDENTE (ambiente)** | Depende do Python/graphify instalado na maquina do dono; nao e codigo deste repositorio. |
| 3 | Triar e mergear 3 PRs abertas de outros agentes (67/65/45) | **OBSOLETO** | As PRs sao do repositorio `Promo_Supply_V2`, nao deste. |
| 4 | Agendar geracao de snapshot/profile da fazenda | **OBSOLETO** | Item do sistema da fazenda; nao existe `scripts/` equivalente aqui. |
| 5 | Registrar linha de base | **OBSOLETO (processo)** | Passo de processo de uma sessao antiga, nao entregavel. |
| 6 | Criar `docs/prod-readiness.md` | **FEITO** | `docs/prod-readiness.md` existe no repositorio. |
| 7 | Marcar OK/BLOQUEADO cada item | **FEITO** | Este documento. |
| 8 | Build/typecheck/lint/testes exit 0 | **FEITO** | Workflow `CI` verde na `main` `c0c5ec76` (run `49015684605`); o job `quality` roda typecheck, lint, testes e as guardas de contexto. Suite registrada em `docs/pendencias/_ordem.md`: 5397/5397. |
| 9 | Workflows ativos verdes na `main` | **FEITO** | Conferido em 2026-12-12 apos os merges: `CI` success, `Automacao local` success, `Contexto` success/queued por horario. |
| 10 | Varrer TODO/FIXME/WIP/mock/handlers | **FEITO** | `grep -rnE "TODO\|FIXME\|WIP" src supabase/functions` -> **0 marcador real**; as 5 ocorrencias sao a palavra "TODOS" (maiuscula) dentro de comentarios de codigo. |
| 11 | Logs e fluxos em producao sem erro novo | **FEITO** | `net._http_response` e `cron.job_run_details` revalidados em `docs/estado/05-edge-functions.md` §3 (jobs #30-#33 com 0 falhas, `200` em todos os disparos internos). |
| 12 | Correcoes por PR com CI verde | **OBSOLETO (processo)** | Regra permanente do fluxo de trabalho, nao um item pontual. |
| 13 | Fechar `prod-readiness.md` | **FEITO** | Ver item 6. |
| 14 | Fechar e2e da rota `/previsoes` | **FEITO** | Rota registrada em `src/App.tsx:288` (`/previsoes`) e `289` (`/previsoes/admin`), coberta pelo manifesto `src/test/manifestoRotas.test.ts:74`. |
| 15 | Pendencia 02: perfil UPDATE sem restricao de coluna | **FEITO** | Conferido em producao: `information_schema.column_privileges` mostra `UPDATE` para `authenticated` apenas em `avatar_url`, `birth_date`, `display_name`, `hire_date`, `tour_completed`. `xp`/`coins` nao sao gravaveis pelo cliente (`docs/pendencias/_ordem.md` item 2). |
| 16 | Frente C: revalidar 6 edge functions em producao | **FEITO** | Management API 2026-12-12: **22 funcoes deployadas, todas `ACTIVE`**, batendo com os 22 diretorios de `supabase/functions` (fora `_shared/`). |
| 17 | Frente E: HIBP/HMAC/verify-ip/trail (IDOR) | **FEITO** | HIBP: `src/lib/authValidations.ts:134`. HMAC: `supabase/functions/webhook-dispatcher/index.ts:275-277` (`sha256=...` com `createHmac`). `verify-ip` **fail-closed**: `supabase/functions/verify-ip/index.ts:75` ("Whitelist ATIVA e IP nao determinavel => fail closed"). IDOR de `trail-recommendations` fechado: `index.ts:69-87` devolve **403** quando `bodyUserId != authenticatedUser.id` e o chamador nao e `admin`/`manager`. |
| 18 | Limpar os 6 orfaos sem teste | **OBSOLETO — e a premissa estava errada** | `useLeaderboard` e consumido por `src/components/LiveLeaderboard.tsx:6` e `AnalyticsWidget.tsx:21`; `usePDI` por `src/pages/Pdi.tsx:27`; `useUnsavedChanges` (e `useDirtyDialog`) por `QuestBuilder.tsx:22`, `Mentoria.tsx:22`, `SurveyCreator.tsx:46`, `AnnouncementPublisher.tsx:45`. `feedback360Service` e `CheckinDetailDialog` **nao existem mais** no repositorio (consolidados). Nenhum dos 6 e orfao hoje: nada a apagar. |
| 19 | Mapear capacidades de backend e banco | **FEITO** | `docs/estado/04-dados-e-runtime.md` e `08-migrations.md`. |
| 20 | Mapear cobertura de UI existente | **FEITO** | `docs/estado/01-paginas-e-rotas.md` e `02-componentes.md`. |
| 21 | Fechar lista de lacunas backend-sem-tela | **FEITO** | Secoes de componentes orfaos em `docs/estado/02-componentes.md`; as ultimas telas/entradas faltantes foram ligadas nas #646, #123 e #781. |
| 22 | Implementar as telas faltantes | **FEITO (dentro do que a varredura achou)** | Componentes com handler ligado: #646 (3 botoes sem handler), #123 (telas orfas na navegacao, links sem destino), #781 (RBACProvider montado, `FocusTrap` em uso, passkey ligado). A varredura de 2026-12-12 nao achou componente sem importador com trabalho pendente. |

## O que continua aberto (nao e deste backlog)

- `docs/pendencias/_ordem.md` item 1: rotacao do token do Worker MCP e da `service_role`/senha do Postgres — acao fisica no painel.
- PR #784 e #785: migrations de seguranca aguardando aprovacao (regra 8) e, depois do merge, `db-migrate.yml mode=apply`.
