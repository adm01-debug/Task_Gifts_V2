# 11 — Duelo semanal nunca era apurado e o premio nunca era pago

**Estado:** fechado e aplicado em producao — `20261270000000_duelo_semanal_no_servidor.sql`
(ledger 2026-12-13), PR #811 squash `53329f28`. Recuperado da PR #803, que estava CONFLICTING.

## Sintoma medido no banco (antes da correcao)

`weekly_challenges` tinha 8 linhas, nenhuma com ganho calculado:

| status | linhas | observacao |
| --- | --- | --- |
| `active` | 7 | semanas de 2026-08-03 a 2026-12-07, 6 delas ja vencidas |
| `completed` | 1 | semana 2026-11-23..29, com `winner_id` **NULL** |

O duelo `completed` e a prova do bug: o cliente marcava `completed` sem apurar vencedor e sem pagar
`xp_reward`/`coin_reward`. Os outros 7 ficaram `active` para sempre porque nada, em lugar nenhum,
fechava a semana.

## Causa

Todo o ciclo vivia no navegador (`weeklyChallengesService` + `useWeeklyChallenge`): criacao do duelo,
calculo de `challenger_xp_gained`/`opponent_xp_gained`, escolha do vencedor e credito do premio. Sem
uma sessao aberta na virada da semana, ninguem apurava. E como o cliente escolhia o vencedor, o
resultado era forjavel.

## Correcao (servidor)

`20261270000000` cria:

- `weekly_challenge_start()` — abre o duelo da semana, gravando `challenger_xp_start`/`opponent_xp_start`
  a partir de `profiles`; o cliente nao informa mais o ponto de partida.
- `weekly_challenge_settle(uuid)` — apura um duelo: recalcula os ganhos pelo XP real, define
  `winner_id` (ou empate) e credita `xp_reward`/`coin_reward` na mesma transacao.
- `weekly_challenges_settle_vencidos()` — apura em lote tudo o que venceu; e o alvo do cron.
- `cron.schedule('weekly-challenge-settle', '10 3 * * *')` — job 69, diario as 03:10 UTC.

Grants conferidos em producao: as duas RPCs de usuario com `authenticated` + `service_role`; a de lote
apenas `postgres` + `service_role`.

## Verificado em producao

- `pg_proc` tem as 3 funcoes; `cron.job` 69 ativo (`active = true`).
- `set role authenticated; select weekly_challenges_settle_vencidos()` → `permission denied`.
- `set role authenticated; select weekly_challenge_start()` → erro `sessao ausente` (exige sessao real).
- O bundle servido em producao contem `weekly_challenge_settle` (chunk `Index-*.js`), ou seja, o front
  novo esta no ar.
