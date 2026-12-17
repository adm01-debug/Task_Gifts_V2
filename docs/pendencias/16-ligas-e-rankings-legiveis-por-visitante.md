# 16 — Liga e ranking de colaborador legiveis por visitante

**Estado:** corrigido na migration `20261281000000_leitura_de_ligas_e_rankings_so_logado.sql`,
**aplicada em produção** (presente no ledger de 2026-12-15; a PR que a trazia foi mergeada).

## O que estava errado

`user_leagues` (`user_id`, `weekly_xp`, `rank_in_league`) e `department_rankings` (`user_id`,
`metrics`, `total_score`, `rank_position`) sao tabelas **por pessoa**, mas as policies de leitura
usavam o papel `public` com `qual = true`:

| Tabela | Policy | Papel | Regra |
|---|---|---|---|
| `user_leagues` | `Everyone can view user leagues` | `public` | `true` |
| `department_rankings` | `Everyone can view rankings` | `public` | `true` |

Somado ao grant `SELECT` para `anon` (que existe nas duas tabelas), isso deixava qualquer visitante
com a anon key do bundle ler a liga de todos os colaboradores sem login.

## Prova ao vivo (2026-12-13, antes da correcao)

```
GET /rest/v1/user_leagues?select=user_id,weekly_xp&limit=3     -> 200
[{"user_id":"69cd...","weekly_xp":0},{"user_id":"0717...","weekly_xp":0}, ...]
GET /rest/v1/department_rankings?select=user_id,total_score    -> 200 []
```

O `user_leagues` respondeu com as 3 linhas existentes. O `department_rankings` respondeu 200 com
lista vazia: a brecha existia mas **nao havia vazado nada real**, porque a tabela esta com 0 linhas —
abriria no primeiro ranking gerado pela rotina.

## Correcao

`ALTER POLICY ... TO authenticated` nas duas policies (mantendo a regra `true`, para que o
colaborador logado continue vendo liga e ranking) e `REVOKE SELECT ... FROM anon` nas duas tabelas.

O app so le essas tabelas em tela autenticada — `src/services/leaguesService.ts:67` e
`src/services/missionsService.ts:258` — entao nao havia caso de uso publico a preservar.

## Verificado

- Sintaxe aplicada em transacao com `ROLLBACK` no projeto de producao: as duas policies passaram a
  `authenticated`.
- Vazamento reproduzido ao vivo antes da correcao (HTTP 200 com dado de terceiros).
- Comportamento de usuario logado inalterado por desenho: a regra `qual` nao mudou, so o papel.
