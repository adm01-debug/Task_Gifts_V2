# Pendencia 07 — o "fato" da economia continua sendo escrito pelo cliente

Estado: **FECHADO em 2026-12-15** — medido no banco de produção: `campaign_participants` e `mentorship_mission_progress` perderam o `INSERT`/`UPDATE`/`DELETE` do cliente (grants de tabela para `authenticated` = só `SELECT`, e as políticas restantes são apenas de leitura). As duas migrations que fecharam a forja (`20261255000000` e `20261256000000`, PR #748) estão no ledger de produção. Ver "Fechamento 2026-12-15" no fim do arquivo.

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

## Atualizacao 2026-12-13 — CONCLUIDO

`supabase/migrations/20261255000000_campanha_e_mentoria_no_servidor.sql` fecha o par que
faltava. As duas tabelas de fato passaram a ser somente leitura para o cliente
(`REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER` + `GRANT SELECT`), as
policies de escrita foram removidas e todo o fluxo virou RPC `SECURITY DEFINER` no
padrao de `complete_quest_assignment` (grava o fato e credita na mesma transacao).

| RPC | Tabela de fato | Quem pode chamar | O que o servidor decide |
|---|---|---|---|
| `accept_campaign_goal(p_campaign_id, p_target)` | `campaign_participants` | o proprio usuario | alvo limitado ao `target_global`; aceite e limpeza da recusa |
| `decline_campaign_goal(p_campaign_id)` | `campaign_participants` | o proprio usuario | recusa e limpeza do aceite |
| `log_campaign_progress(p_campaign_id, p_delta, p_user_id, p_source, p_reference_id, p_note)` | `campaign_participants` + `campaign_progress_events` | o proprio usuario (admin/manager podem lancar por outro) | progresso, evento de auditoria, `progress_percent`, ranking/global via `recalc_campaign_progress_impl`, deteccao de conclusao, marco 25/50/75 e o premio (`greatest(xp_reward, split_rule.xp_per_unit * progress)`) |
| `bulk_enroll_campaign(p_campaign_id)` | `campaign_participants` | admin/manager | inscricao idempotente da equipe do departamento (ou de todos, sem departamento) |
| `mark_mentorship_mission_part(p_pair_id, p_mission_id)` | `mentorship_mission_progress` + `mentorship_pairs` | membro da dupla | flag do lado, respeito ao `mission_type`, credito de **quem concluiu**, `rewards_claimed` e os totais da dupla |

Dois defeitos reais apareceram no caminho e foram corrigidos junto:

1. **Premio de mentoria ia sempre para o mentor.** `economy_reward_source(..., 'mentoring')`
   devolve `mp.mentor_id` como dono, entao o mentorado que concluia a parte dele nunca
   recebia. A fonte nova `mentoring_part` (source_id `'<progress_id>:<role>'`) paga cada
   lado a quem concluiu, mantendo a regra no banco (`completed_by_*` + `auth.uid()`).
2. **Race condition nos totais da dupla.** `bumpPairTotals` fazia
   read-modify-write em `mentorship_pairs`; agora o incremento e um `UPDATE ... SET total =
   total + n` dentro da RPC, e `bumpPairTotals` foi removido do servico.

`salesCampaignsService` (`acceptGoal`, `declineGoal`, `bulkEnroll`, `logProgress`) e
`mentorshipService` (`markMyPart`) foram migrados; o cliente ficou apenas com as
notificacoes in-app/push, que dependem de preferencia do usuario e nao afetam o valor pago.
As 5 RPCs foram declaradas em `src/integrations/supabase/types.ts`.

Prova: `scripts/db-tests/esquema-campanha-e-mentoria.sql` +
`scripts/db-tests/campanha-e-mentoria.sql`, 9 casos em Postgres descartavel
(`scripts/db-tests/rodar.sh`) — escrita direta negada nas 3 tabelas, alvo limitado ao
global, premio pago uma unica vez com o valor do servidor, progresso alheio recusado,
enrollment restrito a admin/manager, premio de mentoria por lado, idempotencia,
`mission_type` respeitado e terceiro recusado. Todos passaram:
`=== TODOS OS CASOS PASSARAM ===`.

Typecheck, eslint dos arquivos tocados e os 28 testes unitarios de
`salesCampaignsService`/`mentorshipService` verdes. **PR aberta aguardando o dono (regra 8:
DDL em producao).**

## Fechamento 2026-12-15 (verificado no banco real)

Medição em `eidsaqymojyuhprobfpn` (produção), sem escrever nada:

```sql
select tablename, policyname, cmd from pg_policies
 where tablename in ('campaign_participants','mentorship_mission_progress');
-- campaign_participants        | participants_select_authenticated      | SELECT
-- mentorship_mission_progress  | Users can view their pair progress     | SELECT

select table_name, string_agg(privilege_type, ',') from information_schema.role_table_grants
 where grantee = 'authenticated'
   and table_name in ('campaign_participants','mentorship_mission_progress') group by 1;
-- campaign_participants       | SELECT
-- mentorship_mission_progress | SELECT

select version from supabase_migrations.schema_migrations
 where version like '20261255%' or version like '20261256%';
-- 20261255000000
-- 20261256000000
```

Leitura: as duas últimas tabelas de fato da lista original não têm mais caminho de escrita pelo
cliente — nenhum `GRANT` de `INSERT`/`UPDATE`/`DELETE` e nenhuma política de escrita para
`authenticated`. `xp_earned`/`coins_earned` de `campaign_participants` e
`mentor_completed_at`/`apprentice_completed_at`/`rewards_claimed` de
`mentorship_mission_progress` só mudam por RPC `SECURITY DEFINER` (`accept_campaign_goal`,
`log_campaign_progress`, `mark_mentorship_mission_part`). Com as 5 tabelas fechadas em
`20261245010000`/`20261243010000`, o item 07 não tem mais superfície aberta.
