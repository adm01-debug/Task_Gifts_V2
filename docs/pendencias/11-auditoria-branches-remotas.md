# Auditoria das branches remotas (2026-12-13)

Metodo: comparar a `main` com cada branch remota de trabalho por **conteudo**, nao por SHA
(squash-merge apaga o hash, entao `--no-merged` mente). Rename detection ligado, porque a `main`
passou por renomeacoes em massa que fazem o diff marcar arquivo movido como deletado.

```
git -c diff.renameLimit=6000 -c diff.renames=1 diff --name-status -M5% origin/main <branch>
```

## `origin/contexto`

Branch do bot "Contexto para agentes de IA (de hora em hora)" ? ele commita snapshots de
documentacao nela, sem PR.

| Marca | Numero | O que e |
| --- | --- | --- |
| `A` (so existe na `contexto`) | **842** | **100% `docs/contexto/**`** ? snapshots de contexto do bot. **Zero** arquivo de `src/`, `supabase/`, `.github/`, `docs/estado/`, `docs/pendencias/` fica exclusivo dela. |
| `M` (conteudo diferente) | 2 | `README.md` e `vercel.json` ? nos dois a `main` esta **a frente** (o `vercel.json` da `contexto` e o provisorio de 1 linha com `ignoreCommand: exit 0`) |
| `R` (renomeado) | 206 | arquivos que a `main` moveu/renomeou |
| `D` (so na `main`) | 2100 | tudo o que o projeto ganhou depois do snapshot |

**Veredito: nenhum trabalho de codigo ficou perdido na `contexto`.** Ela nao tem PR e nao precisa ser
mergeada; nao deve ser apagada ? e o unico espelho dos snapshots do bot.

## `origin-arquivo/**` (refs de resgate do vigia)

**367 refs** hoje (o registro anterior dizia 349; o vigia roda todo dia 12:40 e o numero cresce).
Sao `refs/remotes/origin-arquivo/bundles/<caminho>/pull/<N>/head` ? cabecas de PRs capturadas quando
o vigia encontrou copias do repositorio fora do lugar. Sao **arquivo**, nao branch de trabalho:
nao aparecem em `gh pr list`, nao recebem push, existem para que nenhum conteudo fique so no disco.

## Branches de trabalho (fora `main` e `arquivo/**`)

Varredura de 2026-12-15: **12 branches remotas** fora a `main`, conferidas uma a uma por conteudo
(`git diff origin/main...<branch>` + `sha256sum` arquivo a arquivo).

| Branch | Situacao | Trabalho |
| --- | --- | --- |
| `claude/fix-2fa-exigido-na-sessao-261213-0301` | PR #827 aberta | 2FA exigido na sessao |
| `claude/fix-grant-badge-fechado-261213-1530` | PR #843 aberta | badge deixa de ser concedivel por qualquer um |
| `claude/feat-sre-mede-automacao-261213-1600` | PR #844 aberta | error budget mede automacao |
| `claude/feat-liga-notification-templates-261214-1500` | PR #850 aberta | 7 modelos de notificacao ligados |
| `claude/fix-ligas-e-rankings-so-logado-261214-1930` | PR #855 aberta | ligas e rankings so para quem esta logado |
| `claude/fix-placar-quiz-no-servidor-261215-1200` | PR #858 aberta | placar do quiz calculado no servidor |
| `claude/feat-produtor-telemetria-queries-261215-1400` | PR #860 aberta | produtor de `query_telemetry` |
| `origin/contexto` | bot, sem PR | 1058 arquivos gerados em `docs/contexto/**` |

Duas branches nao tem PR aberta e foram conferidas byte a byte:

- `claude/fix-edges-autodescobertas-261213-1130` ? **mergeada em #839**. Os cinco arquivos de codigo
  (`src/lib/edgeAvailability.ts`, `vite.config.ts`, `vitest.config.ts`, `src/test/edgeAvailability.test.ts`,
  `docs/estado/06-integracoes.md`) estao **identicos** a `main`; `src/vite-env.d.ts` esta **a frente** na
  `main` (la explica por que as diretivas `/// <reference>` precisam vir primeiro). Nada exclusivo dela.
- `claude/chore-2fa-pendencia-declarada-261214-1300` ? **PR #848 fechada sem merge**. Continha 1 linha em
  `scripts/db-audit/migration-pendentes.json` (`public.two_factor_sessions`). O mesmo dado, com texto mais
  completo, esta na branch da **#827** ? a informacao nao se perdeu e, na pior hipotese, e uma linha
  reconstruivel.

## Varredura de conteudo das 424 refs arquivadas (2026-12-13)

As refs `refs/arquivo/**` guardam cabecas de PRs resgatadas pelo vigia. Ate agora elas tinham sido
apenas contadas; ninguem havia comparado o **conteudo** com a `main`. Pergunta respondida aqui:
alguma ref guarda trabalho que nao existe na `main`?

Metodo, reproduzivel a qualquer momento:

    git for-each-ref --format='%(refname)' refs/arquivo              # 424 refs
    git rev-list --objects origin/main | awk 'NF>1{print $1}'        # todo blob que ja existiu na main
    git ls-tree -r <ref>                                             # arvore das 424 pontas
    comm -23 <paths das refs> <paths da main>                        # path que nao existe hoje

Numeros:

- 424 refs, **671.253 entradas** de arvore nas pontas.
- **340 blobs** de ponta que nunca existiram na `main`, em **111 paths**.
- **36 arquivos** de `src/` e `supabase/` com blob divergente ? em **todos** a ponta da ref e igual ou
  mais antiga que o ultimo commit do arquivo na `main` (a `main` esta a frente; exemplos: a migration
  `20261228170000` da ref perdeu o hardening de `get_passkeys_by_email` que a `main` tem, 13 linhas a
  menos; `climate_survey_engine` da ref tem 123 remocoes contra 30 insercoes da `main`).
- Ledger de migracoes: `supabase_migrations.schema_migrations` tem **378** versoes e o repo tem **378**
  arquivos ? os conjuntos sao **identicos**, nem falta nem sobra migration.

Os 111 paths, um a um:

| Grupo | Qtd | Veredito |
| --- | --- | --- |
| `src/tests/unit/*` | 17 | Diretorio **renomeado**: os 17 existem na `main` sob `src/test/`. Nenhum teste perdido. |
| Edge functions podadas | 19 | Removidas de proposito na **PR #54** (2026-11-13): `external-webhook` (825 l.), `external-api` (822 l.), `external-db-bridge` (308 l., bypass total de RLS com service-role), `bitrix24-oauth/-api/-webhook`, `verify-geo` (HTTP puro, fail-open) e as de e-mail/limpeza sem chamador. Zero chamador hoje em `src/` (`git grep`). Registro: `docs/estado/06-integracoes.md:46-48` e `docs/prod-readiness.md:35,142-153`. |
| `docs/contexto/**` | 24 | Grafo/indice **gerado** pelo bot (`graphify`). Regeravel; o `origin/contexto` continua sendo o espelho. |
| `.husky/_/*` | 17 | Shim interno do husky (`.husky/_/`), nao versionado de proposito. Os hooks reais (`.husky/pre-commit`, `.husky/commit-msg`) estao na `main`. |
| `src/` outros | 17 | 12 componentes + 3 hooks + 1 service + 1 page, todos com **zero importador** na `main`: `AdminMetricsCharts`, `AnalyticsBottomSection`, `CheckinDetailDialog`, `CopilotAlertCard`, `DashboardTabs`, `DesktopBackButton`, `MobileBackButton`, `WeeklyMetricCards`, `MobilePullToRefresh`, `usePullToRefresh`, `RateLimitDashboard`, `feedback360Service`; `hooks/use-toast.ts` e `ui/use-toast.ts` sao **proibidos por guarda** (`src/test/avisoUnico.test.tsx:62-65` falha se voltarem); `useLeaderboard` vive em `hooks/useProfiles.ts:62`; `ActivityItem.tsx` virou a interface local de `ActivityByTypeCard.tsx`; `PageTransition.tsx` foi para `src/components/navigation/`. Os demais ja vinham sem importador antes de serem apagados, e a remocao esta registrada em `docs/pendencias/06-orfaos-frontend-etapa-164.md`. |
| Migrations | 2 | Nenhum objeto de banco perdido. `20260727221909_f26719a2_lightning_relampago_schema.sql` era o **script de colagem manual** do relampago (o proprio cabecalho diz "partes nao-apply"), aplicado e presente no ledger; `20261123000001_create_acknowledge_security_digest.sql` era **rascunho anterior com BOM e sem gate de papel** da mesma RPC, substituido por `20261122140000`. Conferido em producao: `lightning_quiz_sessions` + `start/answer/finish_lightning_round` e `acknowledge_security_digest(text)` existem. Registro: `docs/agentes/banco.md:138`. |
| `supabase/tests/climate/` | 2 | Substituidos por `scripts/climate-sql-check/`. |
| Resto | 13 | Artefato, segredo local ou rascunho: `.env.local`, `.mcp.json`, `_cm.txt`, `deno.lock`, `package-lock.json` (o repo usa bun), `dev-8084b.log`, `docs/api/openapi.yaml` (rascunho), `scripts/patch-recharts.cjs` (o `postinstall` foi removido ? `docs/estado/07-infra-ci-testes.md:16`), `scripts/ci/ai-context-generator.unit.mjs`, `public/sw.js` + `public/push-sw.js` + `public/sw-push.js` (o PWA usa o `/sw.js` gerado pelo vite-plugin-pwa e `src/test/pushServiceWorker.test.ts:35` proibe orfaos) e `.github/workflows/prova-backfill-temp.yml` (workflow temporario de prova). |

**Veredito: nenhuma ref guarda trabalho exclusivo de agente.** Tudo o que diverge da `main` e versao
anterior, renomeacao, remocao deliberada documentada ou artefato gerado. Nada a mergear e nada a
apagar ? as refs continuam existindo exatamente como arquivo.

## Nota de operacao

O `vercel.json` da `main` nao tem mais `git.deploymentEnabled.contexto = false`. Na pratica nao muda
nada: o projeto Vercel tem Ignored Build Step, e os checks de PR mostram `Canceled by Ignored Build
Step` ? o build das branches nao-main e cancelado pelo painel, nao pelo arquivo.

## Auditoria de 2026-12-15 — 16 branches `claude/*` e limpeza com prova byte a byte

Depois do merge de #882 a main estava em `8b974c99` e sobraram **16 branches remotas `claude/*` sem PR
aberta**. Cada uma foi medida contra a main, nunca pelo nome do commit.

Metodo, por branch (o que falha o anterior passa para o seguinte):

1. `git rev-list --count origin/main..origin/<branch>` — quantos commits a branch tem a mais.
2. `git cherry origin/main origin/<branch>` — commits cujo patch ja existe na main (marcados `-`).
3. `git diff <merge-base> origin/<branch> > p.diff; git apply -R --check p.diff` — o reverso do patch
   aplica sobre a main? Se sim, a main contem exatamente aquele conteudo (**prova byte a byte**).
4. Para quem falhou em 3: `grep` do conteudo alterado nos arquivos da main, arquivo por arquivo.

Resultado, branch por branch:

| Branch | Commits a mais | Prova | Veredito |
| --- | --- | --- | --- |
| `chore-auditoria-de-branches-261215-1630` | 1 | `git cherry` = 0 pendente | incorporada (#880) |
| `chore-hooks-seo-mortos-261213-1045` | 1 | `git cherry` = 0 pendente | incorporada |
| `chore-remove-topoffenders-morto-261214-1630` | 1 | `git cherry` = 0 pendente | incorporada |
| `feat-desafio-equipe-261213-1721` | 2 | `git cherry` = 0 pendente | incorporada (#844) |
| `feat-produtor-telemetria-queries-261215-1400` | 1 | `git cherry` = 0 pendente | incorporada |
| `feat-seed-cargos-261214-1810` | 1 | `git cherry` = 0 pendente | incorporada |
| `fix-grant-badge-fechado-261213-1530` | 1 | `git cherry` = 0 pendente | incorporada (#843) |
| `fix-ligas-e-rankings-so-logado-261214-1930` | 1 | `git cherry` = 0 pendente | incorporada (#850) |
| `fix-pendencia-2fa-obsoleta-261213-1759` | 1 | `git cherry` = 0 pendente | incorporada |
| `chore-doc-gamificacao-revalidada-261214-1330` | 3 | reverse-apply OK | incorporada |
| `chore-varredura-refs-261213-1747` | 3 | reverse-apply OK | incorporada |
| `feat-sre-mede-automacao-261213-1600` | 2 | reverse-apply OK | incorporada (#852) |
| `chore-varredura-orfaos-261214-1730` | 2 | conteudo conferido na main | incorporada |
| `fix-edges-autodescobertas-261213-1130` | 3 | conteudo conferido na main | incorporada |
| `chore-cobertura-edge-functions-261215-1150` | 5 | conteudo conferido na main | incorporada |
| `chore-2fa-pendencia-declarada-261214-1300` | 1 | conteudo **contrario** a main | **obsoleta** |

Detalhe das 5 que exigiram leitura de arquivo:

- **`chore-varredura-orfaos-261214-1730`** — dois commits: a secao "Varredura de orfaos por importador
  (2026-12-14)" esta em `docs/pendencias/_ordem.md:182` e o `EmptyState` da aba Execucao esta em
  `src/components/admin/positions/TaskExecutionTab.tsx:15,281`. O que difere e so acentuacao: a branch
  gravou `come?ar`/`atribu?da` (mojibake de latin-1) e a main tem `começar`/`atribuída` corrigidos depois.
  A main e mais nova, nada a recuperar.
- **`fix-edges-autodescobertas-261213-1130`** — a descoberta automatica de edge functions no build esta
  inteira na main: `src/lib/edgeAvailability.ts:52` (`__EDGES_DEPLOYADAS__`), `src/vite-env.d.ts:8`,
  `vite.config.ts:46` (`funcoesNoRepositorio()`), `vitest.config.ts:18`. `VITE_DEPLOYED_EDGE_FUNCTIONS`
  continua valendo como lista extra (funcoes publicadas fora do repo), que era o desenho do commit.
- **`chore-cobertura-edge-functions-261215-1150`** — o unico arquivo de codigo e `vitest.config.ts`: a
  exclusao `supabase/functions/*/index.ts` esta em `:62` e as catracas `46/40/35/47` em `:70-73`. Os
  commits de doc (item 07 fechado, placar do quiz no servidor) estao resumidos na secao "Varredura de
  2026-12-15" de `_ordem.md:112-114` e no `Estado` de `07-fato-da-economia-forjavel-pelo-cliente.md:3`;
  a migration `20261282000000_placar_do_quiz_no_servidor.sql` esta no repo. O texto "PLANO-200: 1, 2, 6
  e 9 verificadas" foi superado pelo registro atual, que fecha o **Bloco 1 inteiro**.
- **`chore-2fa-pendencia-declarada-261214-1300`** — **unico caso de conteudo contrario**: o commit
  declarava `public.two_factor_sessions` em `scripts/db-audit/migration-pendentes.json` porque a tabela
  ainda nao existia no banco. A tabela foi aplicada (ledger 382 = 382, `user_two_factor` e
  `two_factor_sessions` existem) e a main tem `"tabelas": {}`. Reaplicar essa branch faria a guarda de
  drift falhar cobrando a remocao da linha — trabalho descartado de proposito pelo proprio fluxo, nao
  trabalho perdido.

### Limpeza executada

Antes de apagar, o conteudo de cada branch foi preservado em tag (regra "nada existe so no disco"):
`arquivo/261215/<slug-da-branch>` para as 16, enviadas ao GitHub (`git ls-remote --tags` confirma 16).
Depois as 16 branches foram apagadas por `DELETE /git/refs/heads/<branch>`. Restaram remotamente apenas
`main`, `contexto` (bot gerado de hora em hora, `contexto.yml:21` manda nunca abrir PR) e as 8 branches
`dependabot/*` que pertencem as PRs #873-#879.

Zero trabalho de agente perdido: 15 branches eram copias do que ja esta na main e 1 era declaracao
vencida que a propria main corrigiu.
