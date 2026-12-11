# Pendencia 07 — o "fato" da economia continua sendo escrito pelo cliente

Estado: **PARCIALMENTE RESOLVIDO em 2026-12-12**. O valor creditado sai do servidor
(`economy_credit` + `economy_reward_source`) e, das 7 tabelas de fato listadas abaixo,
**5 tiveram `INSERT`/`UPDATE`/`DELETE` revogados de `authenticated`** e passaram a ser
escritas apenas por RPC `SECURITY DEFINER`. Restam **2**: `campaign_participants` e
`mentorship_mission_progress` (ver "Atualizacao 2026-12-12" no fim do arquivo).

## Causa

`20261230000000_economia_valor_no_servidor.sql` fez o valor vir de
`economy_reward_source(kind, source_id)`, que devolve `owner_id` e o premio do
catalogo. A garantia que sobra e "existe uma linha em X com `owner_id = auth.uid()`".
Essa linha e gravavel pelo cliente: as policies de INSERT das tabelas de fato
usam apenas `auth.uid() = user_id`, sem prova de que a condicao foi cumprida.

Tabelas com `INSERT` liberado para o dono da linha (medido em `pg_policies`,
2026-12-09):

| Tabela | Policy | `kind` da economia |
|---|---|---|
| `user_achievements` | `System can insert achievements` | `achiev` |
| `module_progress` | `Users can insert own progress` | `trail` |
| `user_challenges` | `Users can insert their own challenges` | `challenge` |
| `user_mission_progress` | `Users can insert own progress` | `mission` |
| `user_seasonal_progress` | `Users can insert own progress` | `seasonal` |
| `onboarding_progress` | `Users can insert own onboarding` | `onboard` |
| `campaign_participants` | `participants_insert_self_or_admin` | `campaign` |
| `mentorship_mission_progress` | `Users can insert progress for their pairs` | `mentoring` |

`attendance_records`, `quest_assignments`, `weekly_challenges` e `kudos` nao tem
INSERT de dono: sao gestor/RH ou outra ponta. `economy_reward_source` tambem
exige estado (`completed_at`, `claimed`) que o `UPDATE` do dono alcanca nas
mesmas tabelas.

## Prova ao vivo (2026-12-09, transacao com ROLLBACK, producao intocada)

Usuario **nao-admin** (`47ac7325…`, `SELECT` de `profiles` antes: `xp=1500`):

| Passo | Resultado |
|---|---|
| `insert into user_achievements (user_id, achievement_id)` apontando para `quiz_master` (800 XP + 200 moedas) | 1 linha inserida |
| `economy_credit(uid, 'achiev', 'quiz_master', 'xp')` | **amount = 800** |
| `select xp from profiles where id = uid` | **2300** (1500 → 2300) |
| `insert into module_progress (user_id, module_id, completed_at)` | 1 linha inserida |
| `economy_credit(uid, 'trail', <module_id>, 'xp')` | **amount = 75** |

Nada disso aparece no front como funcionalidade: o usuario nao precisa de console
do navegador para o INSERT, basta o `POST /rest/v1/<tabela>` com o JWT dele.

## Impacto no negocio

XP, nivel, ranking, ligas, loja e campanhas deixam de refletir trabalho real.
O teto e o catalogo (somar todas as conquistas e todos os modulos abertos), nao o
trabalho do colaborador. `add_coins` da o mesmo caminho para moedas.

## O que o cliente faz hoje (nao e' bug de UI)

`achievementsService.ts:84`, `trailsService.ts:227`, `autoChallengesService.ts:215`,
`missionsService.ts:162`, `onboardingService.ts:143`, `seasonalEventsService.ts:135`,
`salesCampaignsService.ts:247` e `mentorshipService.ts:393` inserem o fato e depois
chamam a RPC de credito. Fechar a policy sem trocar esses pontos trava a feature —
por isso a correcao nao cabe em um `REVOKE`.

## Acao necessaria (arquitetura)

1. Uma RPC por fato, `SECURITY DEFINER`, que **verifica a condicao no servidor** e
   grava o fato + credita na mesma transacao (`complete_trail_module`,
   `unlock_achievement`, `complete_challenge`, `claim_mission`, `claim_onboarding_step`,
   `join_campaign`, `complete_mentorship_mission`).
2. Migrar os 8 servicos para as RPCs e remover os `insert`/`update` diretos.
3. So depois: `DROP POLICY` de INSERT/UPDATE de dono nessas tabelas e `REVOKE
   INSERT, UPDATE` de `authenticated`, como ja foi feito em `profiles`.
4. Teste de RLS real por tabela (INSERT do dono deve falhar) em
   `scripts/db-tests/`.

## Por que nao foi feito nesta sessao

Muda o contrato de 8 servicos e cria 7 RPCs novas — arquitetura da economia, com
risco de regressao em trilhas, conquistas, missoes, onboarding, campanhas,
mentoria e desafios automaticos. Regra 8: decisao do dono.

## Atualizacao 2026-12-12 — o que ja foi fechado e o que resta

Medido em producao via `information_schema.role_table_grants` (grantee `authenticated`):

| Tabela de fato | Grants de escrita para o cliente | RPC que grava |
|---|---|---|
| `user_achievements` | **nenhum** (so `SELECT`) | `unlock_achievement_secure` |
| `module_progress` | **nenhum** (so `SELECT`) | `start_trail_module`, `complete_trail_module` |
| `user_challenges` | **nenhum** (so `SELECT`) | `advance_challenge` |
| `user_mission_progress` | **nenhum** (so `SELECT`) | `ensure_mission_progress`, `advance_mission`, `claim_mission_reward` |
| `user_seasonal_progress` | **nenhum** (so `SELECT`) | `advance_seasonal_challenge`, `claim_seasonal_reward` |
| `onboarding_progress` | **nenhum** (so `SELECT`) | `ensure_onboarding_progress`, `complete_onboarding_step`, `claim_onboarding_step_reward`, `skip_onboarding` |
| `campaign_participants` | **`DELETE, INSERT, SELECT, UPDATE`** — 🔴 segue forjavel | `apply_campaign_import`, `recalc_campaign_progress_impl`, `award_campaign_team_split` (nao cobrem o caminho do usuario) |
| `mentorship_mission_progress` | **`DELETE, INSERT, SELECT, UPDATE`** — 🔴 segue forjavel | nenhuma RPC grava essa tabela |

`grep` em `src/` por `insert`/`update`/`upsert` direto nas 6 tabelas fechadas: **zero**
ocorrencias — a migracao dos servicos aconteceu e a revogacao nao quebrou feature.
`economy_reward_source` exige estado (`completed_at is not null` / `claimed`) em todas as
fontes, entao o que restou e exatamente o par que o cliente ainda consegue satisfazer
sozinho:

- `campaign_participants`: `salesCampaignsService.ts:404,416,447` faz `update({ xp_earned,
  coins_earned, completed_at })` e `insert` de participante; `economy_reward_source` le
  `greatest(cp.xp_earned, c.xp_reward)` com `cp.completed_at is not null` — ambos gravaveis
  pelo dono da linha.
- `mentorship_mission_progress`: `mentorshipService.ts:351,395-396` grava
  `completed_by_mentor`/`completed_by_apprentice` + `mentor_completed_at`/
  `apprentice_completed_at`; o credito (`kind = 'mentoring'`) depende desses campos.

Fechar essas duas tabelas de fato exige o mesmo padrao ja aplicado nas outras seis:
RPC `SECURITY DEFINER` por fato + migracao de `salesCampaignsService` e
`mentorshipService` + `REVOKE INSERT, UPDATE, DELETE` + teste de RLS. **Continua regra 8**
(arquitetura da economia, muda contrato de 2 servicos e cria 2 RPCs).
