# 06 — Secret `VITE_DEPLOYED_EDGE_FUNCTIONS` nao existe no repositorio

**Status:** ABERTO — decisao de infra + segredo (regra 8).
**Descoberto em:** 2026-12-07, ao revisar o achado A62.

## Evidencia

```
$ gh secret list
VITE_SUPABASE_URL        2026-09-05T16:14:38Z
```

Nenhuma outra variavel. `VITE_SUPABASE_PUBLISHABLE_KEY` e
`VITE_DEPLOYED_EDGE_FUNCTIONS` nao existem como secret.

## Por que importa

`.github/workflows/ci.yml` fazia:

```yaml
VITE_DEPLOYED_EDGE_FUNCTIONS: ${{ secrets.VITE_DEPLOYED_EDGE_FUNCTIONS || '' }}
```

Com o secret ausente, a variavel chega **vazia** no job `quality`. Em
`src/lib/edgeAvailability.ts:41`, allowlist vazia resulta em
`isFunctionDeployed() === false` para toda funcao, exceto o piso
`VERIFIED_DEPLOYED` (`passkey-auth`).

Efeito: qualquer build feito com esse env (CI, preview, e o Vercel **se** a
variavel nao estiver no projeto) esconde todos os botoes que dependem de edge
function — sem erro, sem aviso. E o tipo de falha que so aparece quando o cliente
reclama que "o botao nao existe".

O mesmo vale para `VITE_SUPABASE_PUBLISHABLE_KEY`: o `ci.yml` cai no placeholder
`eyJ...placeholder`, o que e intencional (o job nao faz chamada real), mas
significa que o CI nunca valida a chave de verdade.

## O que ja foi feito

A PR #544 (branch `claude/feat-resgate-lote-i-261207-0730`) aplica A62:

- `scripts/ci/check-supabase-env.mjs` passa a **falhar** quando
  `VITE_DEPLOYED_EDGE_FUNCTIONS` esta vazia ou so com virgulas;
- `ci.yml` usa `'ci-sem-edge'` como fallback, para o PR nao quebrar o build e o
  guard continuar protegendo contra allowlist vazia de verdade.

Isso resolve o **CI**. O **Vercel** continua dependendo de a variavel existir no
projeto — nao verificavel daqui sem acesso ao painel.

## O que falta (decisao do dono)

1. Confirmar em Vercel > Project > Settings > Environment Variables que
   `VITE_DEPLOYED_EDGE_FUNCTIONS` existe em Production e Preview, com a lista de
   `.env.example:28`.
2. Criar os secrets `VITE_DEPLOYED_EDGE_FUNCTIONS` e
   `VITE_SUPABASE_PUBLISHABLE_KEY` no repositorio, para o CI deixar de rodar com
   placeholders e allowlist ficticia.
3. Aprovar o merge da #544 (regra 8: toca `ci.yml`).
