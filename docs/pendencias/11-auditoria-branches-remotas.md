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

Levantadas em 2026-12-13: **5 com PR aberta**, todas desta sessao de trabalho
(2FA #827, badges #822, celebracao #825, workflow #794, permissoes #832) ? a branch da doc `#831`
foi mergeada e apagada no mesmo dia. Nao existe branch de outro agente sem PR.

## Nota de operacao

O `vercel.json` da `main` nao tem mais `git.deploymentEnabled.contexto = false`. Na pratica nao muda
nada: o projeto Vercel tem Ignored Build Step, e os checks de PR mostram `Canceled by Ignored Build
Step` ? o build das branches nao-main e cancelado pelo painel, nao pelo arquivo.
