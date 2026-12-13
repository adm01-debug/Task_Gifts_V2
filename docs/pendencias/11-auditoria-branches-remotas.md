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

## Nota de operacao

O `vercel.json` da `main` nao tem mais `git.deploymentEnabled.contexto = false`. Na pratica nao muda
nada: o projeto Vercel tem Ignored Build Step, e os checks de PR mostram `Canceled by Ignored Build
Step` ? o build das branches nao-main e cancelado pelo painel, nao pelo arquivo.
