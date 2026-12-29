# Auditoria das PRs fechadas sem merge (2026-12-13)

Objetivo: provar, arquivo a arquivo, que **nenhuma PR fechada sem merge deixou trabalho exclusivo**.
Medido no repositorio inteiro: **47 PRs `CLOSED`**, 781 `MERGED`, 5 `OPEN`.

## Metodo

Para cada PR, o ref `refs/pull/<N>/head` continua existindo no GitHub ? e o que garante que o trabalho
nao some quando a branch e apagada:

```
git fetch origin pull/<N>/head:refs/remotes/prchk/<N>
MB=$(git merge-base origin/main refs/remotes/prchk/<N>)      # ponto real de divergencia
git diff --diff-filter=A --name-only $MB refs/remotes/prchk/<N>   # arquivos criados pela PR
git show refs/remotes/prchk/<N>:<arquivo> != git show origin/main:<arquivo>
```

`git cherry` nao serve aqui: squash-merge troca o patch-id e todas as PRs aparecem como "nao aplicadas".
O criterio utilizado foi **conteudo**, nao historico.

## Resultado

**25 PRs de codigo fechadas sem merge** (excluidas as 13 do Dependabot, cujos bumps sao regeneraveis,
e as `#802`/`#803`, ja conferidas arquivo a arquivo na `_ordem.md`):

| Verificacao | Resultado |
| --- | --- |
| Arquivos criados por essas PRs que existem na `main` | **71 de 71** |
| Arquivos criados que faltam na `main` | **0** |
| PRs cujo comportamento-chave foi encontrado na `main` | **25 de 25** |

As duas unicas ausencias de arquivo em toda a varredura sao intencionais:

- `supabase/functions/migrate-helper/*` (PR `#249`) ? funcao **removida de proposito** em 2026-12-09 por
  vazar `service_role`; a propria PR era o conserto e o fechamento veio por outro caminho
  (`docs/incidente-migrate-helper.md`). Nao ha nada a recuperar.
- `src/tests/unit/shop.test.ts` (PR `#147`) ? pasta `src/tests/unit/` substituida por `src/test/`; o
  comportamento coberto esta em `src/test/shopPurchaseRpc.test.ts` e `src/test/shopService.test.ts`.

## Amostras conferidas uma a uma (conteudo, nao nome)

- `#399` ? rota `/loja/admin` existe na `main` com label `Administrar loja` (a PR usava `Administrar Loja`;
  houve ajuste de capitalizacao depois) e `src/lib/rotaSemelhante.ts` esta identico.
- `#147` ? `CreatePromotionInput` e `getActivePromotions`/`getAllPromotionsAdmin` existem na `main`; o tipo
  foi reformulado em `PromotionColumns`, o que e evolucao, nao perda.
- `#384` ? `SkipLinks`, `AccessibilityProvider` e `useAccessibilityOpcoes` estao em `src/App.tsx` da `main`.
- `#182` ? `types.ts` da `main` tem `Args` de RPC demografica com `p_option_id`/`p_question_id`;
  `demographicsService` presente.
- `#778` ? `rbacService.getRolePermissionsMatrix` existe e e usado por `src/components/rbac/PermissionMatrixTab.tsx:22`.
- `#803`/`#802` ? `weeklyChallengesService.ts` da `main` e identico ao head da `#803` (`08c4ce35`) e
  `quizStatsService.ts` esta a frente do head da `#802` (`fff1818d`).

## Dependabot (13 PRs)

`#631`, `#625`, `#66`, `#65`, `#18`, `#16`, `#15`, `#14`, `#13`, `#12`, `#10`, `#9`, `#8` ? bumps de
dependencia fechados. Bump de dependencia nao e trabalho de agente: o estado efetivo esta em
`package.json`/`bun.lock` da `main`, e qualquer versao pode ser reproduzida pelo Dependabot de novo.
Nada a recuperar.

## Trabalho que existia so no disco (fechado em 2026-12-13)

Varredura de `git worktree list`, `git status` e `git rev-list --all --not --remotes` no clone
`~/projetos/Task_Gifts_V2`:

- **0 alteracao nao commitada** em todos os worktrees (o unico ruido recorrente e
  `.impeccable/hook.cache.json`, artefato de hook).
- **2 branches locais nunca enviadas** ao GitHub, ambas com 1 commit:

| Branch | Commit | Situacao |
| --- | --- | --- |
| `claude/chore-errata-prs-fechadas-261213-0715` | `61529df7` | conteudo do `_ordem.md` **identico ao da `main`** (entrou pela `#833`) |
| `claude/fix-teste-busca-recompensa-flaky-261213-0410` | `7e8019ac` | `src/test/buscaTelasAcoes173.test.tsx` **identico ao da `main`** (diff vazio) |

Nenhuma das duas tinha trabalho exclusivo, mas as duas estavam **somente no disco**. Preservadas como
tags remotas antes de apagar as branches locais:

```
arquivo/2026-12-13/errata-prs-fechadas      -> 61529df7
arquivo/2026-12-13/busca-recompensa-flaky   -> 7e8019ac
```

- Os **723 commits** que `git rev-list --all --not --remotes` lista vivem em `refs/arquivo/bundles/...`
  (424 refs locais de espelho do vigia, 173 refs de `pull/<N>/head`). Sao copias de refs que o GitHub
  mantem: conferido por sha em amostra (`pull/126/head` local `ca5fac46` = `origin` `ca5fac46`). Nada
  exclusivo do disco. O acervo fica como backup local; empurrar 424 refs de bundle nao agrega.

## Reverificacao de 2026-12-15

As PRs fechadas sem merge depois da varredura anterior foram conferidas pelo mesmo metodo (conteudo,
nao historico). Para cada uma: `git fetch origin pull/<N>/head`, merge-base real, arquivos criados
comparados por `sha256` e cada linha `+` do patch procurada na `main`.

| PR | Arquivos criados | Linhas `+` ausentes na `main` | Veredito |
| --- | --- | --- | --- |
| `#707` (fatos da economia) | 1 migration + 11 `service`/`test` | 1 | a linha existe na `main` com indentacao de 3 espacos em vez de 4 (`docs/pendencias/_ordem.md:23`); a migration `20261245010000` e os servicos estao identicos |
| `#767` (blocklist) | `_shared/blocklist.ts`, `blocklist_test.ts`, migration `20261261000000` | 1 | `verify-ip/index.ts` da `main` importa `consultarIpBloqueado, ipConsultavel` - o import da PR esta contido e ampliado |
| `#779` (humor por periodo) | 2 testes | 0 | `MoodAnalytics.tsx` e `useMoodTracker.ts` contem todas as linhas da PR |
| `#848` (pendencia do 2FA) | nenhum (so JSON) | 3 | o bloco `public.two_factor_sessions` de `migration-pendentes.json` esta na branch da **#827** (aberta), com texto melhor; nada exclusivo |

**Nenhuma linha de codigo de agente ficou so em PR fechada.** Fechar uma PR nao apaga o ref
`refs/pull/<N>/head`, entao o conteudo continua recuperavel mesmo que a branch seja apagada.

## Reverificacao de 2026-12-29

As 8 PRs fechadas sem merge depois de 2026-12-15 foram conferidas pelo mesmo metodo (ref
`refs/pull/<N>/head` + merge-base real + conteudo, nunca historico).

| PR | O que tinha | Veredito |
| --- | --- | --- |
| `#1200` | 26 arquivos (migrations + testes) | **todos identicos** a `main` — comparacao arquivo por arquivo |
| `#1181` | 25 arquivos + 6 migrations | 25 identicos a `main`; as 6 migrations byte a byte iguais as da **#1210** (a de certificado so mudou de nome, sha `0463a537903e`) — tag `arquivo/20261229/pr-1181` |
| `#1141` | exclusao logica (draft) | `esquema-exclusao-logica.sql`, `registrosExcluidosService.ts` e o teste identicos a **#1208**; o resto e versao **mais nova** na #1208 |
| `#1179` | 6 arquivos (tabelas, Progress, virgula) | a `main` esta **a frente** nos 6: a tabela de telemetria tem as mesmas colunas com rotulo melhor ("Tabela ou função"), o score usa `formatNumber` e o MTTR virou KPI |
| `#1035` | 54 arquivos de sombra (E075) | nenhum arquivo criado pela PR; todos os tocados existem na `main` |
| `#1100` | grafo do Graphify (2 arquivos) | artefato gerado de novo a cada execucao do bot; a branch `automation/graphify` continua viva e atualiza sozinha |
| `#1017` | 11 arquivos em `_arquivo-agentes/2026-12-15/task-zappmsg/` | 2 dos 4 arquivos de codigo (`_shared/zapp-mensagens.ts` e o teste) identicos a `main`; os outros 2 (`MensagensColaboradores.tsx`, `zappMensagensService.ts`) estavam **mais simples** que a `main` — a tela evoluiu (status, grupo, RPC `zapp_colaboradores_do_departamento`, opt-out) |
| `#1190` | bump de dependencias (Dependabot) | dependencia, nao trabalho de agente |

**Nenhuma linha de codigo de agente ficou so em PR fechada.** Como fechar nao apaga `refs/pull/<N>/head`,
todo esse conteudo continua recuperavel; as branches `claude/` correspondentes ficaram sob tags
`arquivo/20261229/*` antes de qualquer remocao.
