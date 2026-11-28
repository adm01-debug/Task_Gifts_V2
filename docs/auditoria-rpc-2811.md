# Auditoria das RPCs do front contra o banco vivo

Data: 28/11/2026. Medicao direta em producao (projeto `eidsaqymojyuhprobfpn`).

## Metodo

1. Extraidor de chamadas: varredura de `src/**/*.ts(x)` por `rpc("<nome>"` -> 152 nomes unicos.
2. Contrato real: `pg_proc` + `pg_get_function_arguments` + `prosecdef` + `proconfig` no schema `public`.
3. Comparacao de nome e de argumentos enviados versus argumentos aceitos.

## Resultados

| Verificacao | Resultado |
|---|---|
| RPCs chamadas pelo front que **nao existem** no banco | **0 de 152** |
| RPCs sem `search_path` fixo ou sem `SECURITY DEFINER` | **0** |
| Argumentos enviados que o banco **nao aceita** | **0** |

O detector foi validado com uma chamada falsa injetada
(`rpc("add_xp", { p_kind_campo_errado: ... })`): acusou corretamente, entao o zero e real.

## O que a auditoria pegou

Nenhum nome ou argumento invalido. O bug que a motivou - `kind = "legacy"` recusado pela
RPC `add_xp` - **nao aparece** nessa comparacao porque o *nome* do argumento estava correto;
o valor e que era invalido. Corrigido na PR #253.

Argumentos omitidos pelo front e que **nao** quebram: todos tem `DEFAULT` no banco
(`add_xp.p_bonus`, `place_auction_bid.p_dedupe_key`, `get_engagement_*`, `get_memory_leaderboard`,
`generate_executive_monthly_report`, `list_stuck_board_players.p_trail_id`, `grant_scratch_card.p_source_ref`,
`submit_engagement_answer.p_normalized_score/p_text_answer`, `create_auction_draft.p_reward_id`,
`create_prediction_market.p_resolves_at`, `get_burn_rate._slo`, `get_engagement_pillar_benchmark.p_region`).

Sem default no banco e sempre enviados pelo front: `place_auction_bid.p_auction_id/p_amount`,
`save_board_trail.p_trail_id`.

## Limite deste metodo

Ele compara **forma**, nao **conteudo**. Um argumento com nome valido e valor recusado pela
funcao (como `legacy`) passa. Para cobrir isso seria preciso executar cada RPC contra o banco
com dado real - nao feito nesta rodada.
## Cobertura ampliada (28/11, rodada seguinte)

Mesmo metodo aplicado a tabelas, colunas e ao backend:

| Verificacao | Escopo | Inexistentes |
|---|---|---|
| Tabelas chamadas pelo front | 180 | **0** |
| Colunas lidas pelo front (`select`) | 393 selects, sem relacionamento aninhado | **0** |
| Tabelas chamadas pelas Edge Functions | 32 | **0** |
| RPCs chamadas pelas Edge Functions | 12 | **0** |

Ambos os detectores (argumentos e colunas) foram validados com entrada falsa injetada.

Fonte do contrato: `information_schema.columns` (244 tabelas) e `pg_proc` no banco vivo.
Selects com relacionamento aninhado (`select("*, tabela(...)")`) foram ignorados pelo
extrator e **nao** estao cobertos por esta checagem.
## Relacionamentos aninhados (28/11, terceira rodada)

O ponto cego declarado acima foi fechado por **execucao real contra o PostgREST de producao**,
nao por inspecao de schema.

Escopo: 22 `select` com relacionamento aninhado em `src/`, exercitados com a mesma expressao
de `select` que o front usa (ex.: `campaign_participants?select=id,campaign:sales_campaigns(name)`).

| Resultado | Quantidade |
|---|---|
| Relacionamentos resolvidos pelo servidor | **22 de 22** |
| Erro `PGRST200` / relacao nao encontrada | **0** |

Relacoes testadas: `sales_campaigns`, `development_plans!inner`, `achievements`, `board_tiles`,
`quiz_options`, `wager_questions`, `team_members`, `departments`, `positions`,
`department_missions`, `quest_steps`, `quest_assignments`, `sequence_steps`, `shop_rewards`,
`profiles` (via `shop_purchases`) e `user_positions`.

### Falso positivo que quase entrou

`sequence_steps` **nao tem** chave estrangeira explicita para `sequence_procedures`, mas a
consulta `sequence_procedures?select=...,sequence_steps(...)` responde com as 7 etapas reais do
procedimento "Onboarding de novos funcionarios". O PostgREST resolve pela convencao
`<tabela_singular>_id` (`sequence_steps.procedure_id`), entao ausencia de FK declarada nao
implica relacao quebrada. Medido, nao suposto.