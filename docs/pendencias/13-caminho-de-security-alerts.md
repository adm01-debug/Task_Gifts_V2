# 13 — O caminho de `security_alerts` ate o runbook nunca foi exercitado

**Status:** FECHADO — validado em producao em 2026-12-13 (sem migration, sem codigo novo)
**Origem:** pendencia levantada na auditoria de seguranca (`docs/estado/02-componentes.md`)

## Sintoma

`security_alerts` tinha **0 linhas** desde sempre. Os produtores existiam no repositorio
(`src/lib/luckyWheelPayoutAlerts.ts`, `src/lib/luckyWheelComparisonAlerts.ts`, reimplementados na rotina SQL
`raise_lucky_wheel_window_alerts`) e o painel existia (`src/components/security/SecurityAlertsPanel.tsx`),
mas ninguem nunca tinha visto o caminho funcionar ponta a ponta: alerta gravado -> painel le -> link do
playbook abre. Sem essa prova nao dava para separar "nao houve incidente" de "a gravacao esta quebrada".

## O que foi medido antes

| Item | Resultado |
| --- | --- |
| `security_alerts` | 0 linhas |
| Produtores | `luckyWheel*` emitem `critical` / `high` / `medium` — todos aceitos pelo CHECK da tabela |
| Rotina SQL | `raise_lucky_wheel_window_alerts`: `SECURITY DEFINER`, ACL `postgres` + `service_role` |
| Agendamento | cron `18`, `5 6 * * *`, `succeeded` / `1 row` todo dia desde 10/12 |

Ou seja: a ausencia de linhas era ausencia de violacao estatistica na roleta, nao defeito — mas isso ainda
era inferencia.

## Validacao executada

1. Inserida uma linha de teste em `security_alerts`: `alert_type='lucky_wheel_duplicate_spins'`,
   `severity='medium'`, `runbook_slug='lucky-wheel-duplicate-spins'`,
   `metadata={"origem":"validacao","temporario":true}` — id `f9433ae5-dd77-4a9b-a294-6aa5741f42f9`.
2. Lida de volta pelo banco em tres identidades:

| Identidade | `select count(*) from security_alerts` |
| --- | --- |
| `authenticated` com claim de admin (`69cd2b25`) | **1** (o alerta, com o `runbook_slug` certo) |
| `authenticated` com claim de usuario comum | **0** |
| `anon` | `permission denied for table security_alerts` |

3. Playbook e rota cobertos por teste: `src/test/securityAlertsRunbook.test.tsx` (4 casos) prova que
   `alertTypeToRunbookSlug('lucky_wheel_duplicate_spins')` resolve para um runbook com passos, que o painel
   aponta para o playbook **detalhado** e que `/admin/runbook/:type` renderiza o playbook em vez de
   "Runbook nao encontrado". `src/test/predictionRunbooks.test.ts` (4 casos) cobre o mesmo para previsoes.
   Execucao: **8/8 passando**.
4. O alerta de teste foi marcado como resolvido (`resolved_by` = admin, `resolution_notes` explicando o
   teste). Estado final: `security_alerts` = **1 linha, 0 pendentes** — nenhum alerta falso fica na fila.

## Veredito

O caminho de ponta a ponta esta intacto: a tabela aceita o `alert_type` e a `severity` que os produtores
emitem, o admin le, o usuario comum nao le, o `anon` nem tem grant, e o slug gravado abre o playbook. O que
falta e acontecer uma violacao real de payout para a primeira linha nascer sozinha — e o cron diario das
06:05 UTC faz essa checagem sem intervencao.
