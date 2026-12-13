# 08 — Prêmio perdido quando o crédito sai numa segunda chamada

**Estado:** FECHADO e aplicado em produção — `20261267000000_credito_junto_do_fato_missao_e_ponto.sql`
(ledger 2026-12-13). `claim_mission_reward` e `attendance_check_in` creditam na mesma transação;
o cliente não faz mais a segunda chamada de `addXp`/`addCoins` nesses fluxos.

## Causa

Dois fluxos gravavam o fato na RPC e pagavam o prêmio numa **segunda** chamada do cliente:

- `attendanceService.checkIn` (`src/services/attendanceService.ts`): `attendance_check_in()` grava a
  batida e o streak; o XP saía depois, em `profilesService.addXp`.
- `missionsService.claimReward` (`src/services/missionsService.ts`): `claim_mission_reward()` marcava
  `claimed`; o XP/moedas saíam depois, em `addXp`/`addCoins`.

Se a segunda chamada falhasse (rede caindo, aba fechada, app morto), o fato ficava gravado e o prêmio
**não saía**. E como `economy_credit` é idempotente por (`user_id`, `kind`, `source_id`, `credit`), tentar
de novo devolvia `already = true` e creditava zero: a perda era definitiva.

Havia ainda um segundo erro no mesmo caminho: `add_xp` não recebia o bônus de marco de streak, então o
servidor creditava só `attendance_settings.xp_punctual_checkin` e o prêmio de marco (o dobro, na
configuração padrão de 15 + 15) nunca era pago como bônus.

## Correção

`supabase/migrations/20261267000000_credito_junto_do_fato_missao_e_ponto.sql`

- `claim_mission_reward(uuid)` passa a marcar `claimed` e creditar XP/moedas na **mesma transação**,
  devolvendo `xp_credited` e `coins_credited`.
- `attendance_check_in()` passa a creditar o XP na mesma transação, com `add_xp(..., p_bonus)` para o
  bônus de marco de streak, e devolve `xp_credited`, `xp_base` e `bonus_xp`.
- O front lê os campos novos e **para de creditar por fora**; quando a RPC ainda é a versão antiga (sem
  os campos), o caminho de crédito anterior continua funcionando — nenhum ambiente perde função durante
  o rollout.

## Verificação

- Postgres 16 descartável (`docker`, container `pg267`) com as funções-base de produção:
  - T1 missão concluída → `xp_credited=120`, `coins_credited=40`, perfil 100→220 XP e 10→50 moedas.
  - T2 segundo resgate → recusado com `22023`, nada creditado.
  - T3 missão aberta → recusada, nada creditado.
  - T4 ponto pontual com marco de 2 dias → `xp_base=15`, `bonus_xp=5`, `xp_credited=20`, streak 1→2.
  - T5 segunda batida no dia → recusada com `23505`.
  - T6 ponto atrasado → `xp_credited=0`, perfil intacto.
  - T7 `anon` → sem EXECUTE.
  - T8 `economy_grants` → 3 linhas, nada creditado duas vezes.
- `bunx vitest run` em `pontoNoServidor.test.ts`, `missionClaimRpc.test.ts`, `attendanceService.test.ts`,
  `missionsService.test.ts`, `pontoDizHorarioERede.test.tsx`, `attendanceModuleRelogioVivo.test.tsx`:
  **6 arquivos, 56 testes verdes**. `tsc -p tsconfig.tests.json` sem erro.