# Verificacao ao vivo ? 2026-12-13 (pos-merges do dia)

Tudo abaixo foi **executado**, nao deduzido. Cada bloco traz o comando reproduzivel.

## 1. Testes de RLS e de acesso a RPC contra producao real

`src/test/rls.test.ts` e `src/test/rpcAccess.test.ts` sao pulados na CI quando faltam as chaves
publicas (`describe.skip` com aviso no log). Rodei os dois **contra o projeto de producao**, com a
chave anon do bundle (`RLS_TESTS_REQUIRED=1` transforma pulo silencioso em falha):

```
set -a; . .env; set +a
RLS_TESTS_REQUIRED=1 ./node_modules/.bin/vitest run src/test/rls.test.ts src/test/rpcAccess.test.ts
```

Resultado: **2 arquivos, 17 testes, 17 passed**. Confirma ao vivo que `anon` nao le `profiles` e que
as RPCs admin-only (`get_executive_metrics`, `get_department_metrics`, `get_monthly_trends`,
`get_security_stats`, `get_quiz_category_stats`, `get_leaderboard_api`) recusam `anon`.

## 2. Suite completa na `main` pos-merges

```
bun install --frozen-lockfile
./node_modules/.bin/vitest run
```

**584 passed | 2 skipped (586 arquivos), 5482 passed | 17 skipped (5499 testes)**. Os 2 arquivos
pulados sao exatamente os de RLS/RPC access (item 1), por falta de env na CI.

## 3. Cron do banco

`cron.job` em producao: **38 jobs, todos `active`** ? incluindo `burn-rate-monitor-5min` (31),
`error-budget-monitor-daily` (32), `webhook-health-monitor-every-15min` (34),
`push-outbox-dispatcher` (30), `security-weekly-digest` (33), `varredura-brute-force` (68) e
`weekly-challenge-settle` (69).

`cron.job_run_details` nas ultimas 48h: **0 execucoes com status diferente de `succeeded`**.

## 4. Edge functions com `verify_jwt = false`

Sete no `supabase/config.toml`: `passkey-auth`, `push-public-key`, `push-outbox-dispatcher`,
`security-weekly-digest`, `burn-rate-monitor`, `error-budget-monitor`, `webhook-health-monitor` e
`dispatch-critical-alert`. Todas conferidas no codigo:

| Funcao | Guarda |
| --- | --- |
| `passkey-auth`, `push-public-key` | publicas por desenho (login por passkey / chave VAPID publica) |
| `push-outbox-dispatcher`, `burn-rate-monitor`, `error-budget-monitor`, `webhook-health-monitor` | `guardInternalRequest` (`_shared/security.ts`) |
| `security-weekly-digest` | `x-internal-secret` + comparacao timing-safe contra `CRON_SECRET`/`INTERNAL_FUNCTION_SECRET` |
| `dispatch-critical-alert` | `verifyServiceRole` |

Probe HTTP sem credencial em todas as 22 funcoes: 401 (verify_jwt ativo) ou 200/500 apenas nas
publicas por desenho ? nenhuma funcao de trabalho respondeu sem segredo.

## 5. Varredura de trabalho parcial no front

- `src/pages/*.tsx` sem rota em `App.tsx`: **0**.
- `src/services/*.ts` sem importador fora de testes: **0**.
- `TODO/FIXME/HACK` reais em `src/`: **0** (as ocorrencias sao a palavra "todos" em comentarios).
- `onClick={() => {}}` / `onClick={undefined}`: **0**.

## 6. Deploy

Commit `e7c3ee90` (`#833`, doc das branches) ? deployment do Vercel **`success`** as
`2026-12-13T08:02:32Z`. `e7c3ee90` ja contem `#832` (`3a749372`, permissoes pela RPC atomica).
