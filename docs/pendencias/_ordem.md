# Ordem das pendencias (por impacto no negocio / custo / retrabalho)

1. **01-mcp-json-com-segredo** — ABERTO em parte: o `.mcp.json` saiu do indice e ha guarda em CI, mas **o token continua valido** ate ser rotacionado no Worker. Maior risco (dado + RLS bypass).
2. **02-profiles-update-sem-restricao-de-coluna** — CONCLUIDO e verificado em producao (PR #78 aplicada; `authenticated` so edita 4 colunas seguras). Risco residual: as RPCs de economia aceitam `p_amount` arbitrario do proprio usuario (falta calculo server-side) — proximo passo de arquitetura.
3. **03-csp-hibp-pwnedpasswords** — CONCLUIDO (PR #71 mergeada em 2026-11-20).
4. **04-navegacao** — CONCLUIDO (PR #72 mergeada em 2026-11-20).
5. **05-lockfiles-triplos** — DESCARTADO (nao bloqueia; bun e o lock efetivo, CI green).

6. **06-secret-edge-allowlist-ausente** — REVALIDADO 2026-12-08: o Vercel NAO esta vazio (14 das 16 funcoes no bundle publicado); faltava a `ai-coach` e ela saiu invisivel do site. Piso `VERIFIED_DEPLOYED` cobre. Falta so criar o secret no repo.

Racional: seguranca/dados (1,2) antes de conveniencia (5). Os itens 3, 4, 5 e 6 estao fechados (o 6 pelo piso de funcoes deployadas + doc revalidado; criar o secret do repo e conveniencia, nao bloqueia nada). O 6 nasceu da revisao de A62 (2026-12-07): o guard de build foi aplicado na #544, mas criar o secret e conferir o Vercel continua sendo decisao de infra.
