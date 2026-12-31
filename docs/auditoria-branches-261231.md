# Auditoria de branches — 2026-12-31

Inventário congelado em **2026-12-31T11:42Z**. `D = origin/main = b68a80a8f6be7f07ca87e7a62d0df32544269e94`
(árvore `42e35d069a2cf296df99eee11ed3959c65a53b3c`). PRs abertas: **nenhuma** (GraphQL `pullRequests(states: OPEN)` vazio).

**Resultado:** 4 branches além da `main`, as 4 com commit nas 24h anteriores ao inventário → **ATIVA**, nenhuma
excluída e nenhuma alterada. Só a `main` é protegida.

## Tabela

| Branch | SHA da ponta | Último commit (UTC) · autor | Frente/atrás de D | PRs | Veredito |
|---|---|---|---|---|---|
| `automation/graphify` | `f3b77c8123264934c857199cd015aa9922e1a918` | 2026-12-31 06:34 · github-actions[bot] | 1 / 1 | nenhuma | **ATIVA** (bot) |
| `contexto` | `1be2bbab9a7c44464d9a6f3d93a4ed791adeb87b` | 2026-12-31 11:22 · contexto[bot] | 1029 / 4525, sem ancestral comum | nenhuma | **ATIVA** (bot, permanente) |
| `copilot/reb-e338-porta-360-301230-1405` | `30a3539805e0f2ce52bdf3d1eb31eccae3c56431` | 2026-12-30 17:07 · adm01-debug | 1 / 13 | #1260 fechada sem merge | **ATIVA** (18h35) |
| `copilot/test-e338-porta-360-301230-0905` | `99ec420ef6589a5ceb945600675579040ad70879` | 2026-12-30 11:49 · copilot | 5 / 15 | #1255 fechada sem merge | **ATIVA** (23h53) |
| `claude/chore-auditoria-branches-261231-1144` | ver a PR deste relatório | 2026-12-31 · esta sessão | — | a deste relatório | apagada após o merge |

## Prova por branch

Passo 1 `git rev-list --count D..B`; passo 2 `git merge-tree --write-tree D B`.

### `automation/graphify`
- Passo 2: saída 0, árvore `f2b07601…` ≠ D. Resíduo: `graphify-out/GRAPH_REPORT.md` e `graphify-out/manifest.json`.
- Arquivos gerados. O workflow recria a branch com `--force` a cada execução (`.github/workflows/graphify-diario.yml:105`).
- A atualização **não chega à `main`**: ver "Achados", item 1.

### `contexto`
- Passo 2: saída 128 (`refusing to merge unrelated histories`). Dos 1200 arquivos, 1196 não existem em D.
- É a branch de publicação do contexto gerado (`.github/workflows/contexto.yml:21,71`), lida pelo CI
  (`.github/workflows/ci.yml:134`). Não deve ser apagada nem virar PR.

### `copilot/reb-e338-porta-360-301230-1405`
- Passo 2: saída 0, árvore `e6704159…` ≠ D. Resíduo de 2 arquivos, os dois **OBSOLETOS**:

| Arquivo | Substituído por |
|---|---|
| `supabase/migrations/20261304100000_teste_porta_indicadores_360.sql` | `47a22d3c` (#1265) → `scripts/db-tests/porta-indicadores-360.sql`. O cabeçalho registra o motivo: como migration, a prova rodaria em produção criando usuário e papel de admin. |
| `supabase/rollbacks/20261304100000_teste_porta_indicadores_360.down.sql` | Só emite `RAISE NOTICE 'nada a desfazer'`; sem a migration, não tem função. |

### `copilot/test-e338-porta-360-301230-0905`
- Passo 2: saída 0, árvore `ccb5ffcd…` ≠ D. Resíduo de 4 arquivos, todos **OBSOLETOS**: os 2 acima (mesmos blobs
  `2911a87d` e `6cb3114e`) mais:

| Arquivo | Substituído por |
|---|---|
| `supabase/migrations/20261304091000_teste_peso_inicial_bonus_e_estorno.sql` | `a95037a6` (#1254) → `scripts/db-tests/e456-pesos-inicial-bonus-estorno.sql`. O diff entre os dois é só o comentário do cabeçalho (4 linhas novas, 2 removidas). |
| `supabase/rollbacks/20261304091000_teste_peso_inicial_bonus_e_estorno.down.sql` | Só emite `RAISE NOTICE 'nada a desfazer'`. |

- O restante já está em D: a migration `20261304090000` e o rollback dela têm blobs idênticos (`f14b49fd`, `aed5cafb`),
  e `src/integrations/supabase/types.ts` não aparece no resíduo.

### Banco de produção (leitura, 11:43Z)
Em `supabase_migrations.schema_migrations`, das versões `20261304%` só consta `20261304090000`. As migrations de teste
`20261304091000` e `20261304100000` não constam. Não há usuário `prova-e338@exemplo.invalid` nem chave de prova em
`indicadores_360_chaves`.

### Restauração
As duas `copilot/*` já têm tag na própria ponta: `arquivo/20261230/pr-1255` → `99ec420e` e
`arquivo/2026-12-30/pr-1260-teste-migration` → `30a35398`. Excluí-las depois das 24h, com as pontas inalteradas, não
perde conteúdo.

## Achados (fora do escopo, nada foi alterado)

1. **O grafo do código não se atualiza na `main`.** As 4 execuções mais recentes do `graphify-diario.yml` (28 a 31/12)
   falharam. Na de 31/12 (run 52916564776), o erro foi `GitHub Actions is not permitted to create or approve pull
   requests`. O último commit em `graphify-out/` na `main` é de 21/12 (`99426dfc`).
2. **A migration `20261304091100` (correção de pesos da E456, #1272) está na `main` e não consta no ledger de produção**
   às 11:43Z. O merge foi às 11:17Z do mesmo dia.
