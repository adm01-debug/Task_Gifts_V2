# Resgate — fotos do vigia de 29/11 (tgv2-guard e tg_work)

Registro do que foi recuperado das duas refs `refs/arquivo/vigia/.../completo`, que guardavam
checkouts antigos do projeto e foram as **únicas** portadoras de credenciais reais no
repositório. As refs foram apagadas depois que este conteúdo foi preservado aqui.

## Origem

| Ref | Commit | Checkout de origem |
|---|---|---|
| `refs/arquivo/vigia/mnt/c/Users/Joaquim_Ataides/AppData/Local/Temp/tgv2-guard/completo` | `27c75b7cf` | `/mnt/c/.../Temp/tgv2-guard` |
| `refs/arquivo/vigia/mnt/c/Users/Joaquim_Ataides/AppData/Local/Temp/tg_work/completo` | `9f4792a6f` | `/mnt/c/.../Temp/tg_work` |

## O que era exclusivo das fotos

Comparação byte a byte das árvores contra a `main` (`5665fcc7`):

| Categoria | Destino |
|---|---|
| `.env.local` de `tgv2-guard` (URL + chave publicável + anon key do Supabase) | **não preservado** — a anon key é pública por desenho e já está coberta por RLS; valores idênticos ao `.env.example`/bundle |
| `.env.local` de `tg_work` (1.239 bytes, `VERCEL_OIDC_TOKEN` de curta duração) | **não preservado** — token efêmero do Vercel CLI, expirado; preservar não tem valor |
| `supabase/functions/migrate-helper/` | preservado em `migrate-helper/` **com a `ACCESS_KEY` removida**; ver `docs/incidente-migrate-helper.md` |
| `docs/api/openapi.yaml` | preservado em `api/openapi.yaml` ? ausente do snapshot comparado; na `main` ele existiu e foi **removido no PR #754** por nao descrever a API real (`docs/estado/09-validacao-e-errata.md`, item 3.3) |
| `.mcp.json` | preservado em `mcp/mcp.json` **com o token do Worker MCP removido** |
| 17 arquivos `.husky/_/*` | ignorados — gerados por `husky install` |
| ~1.400 arquivos que também existem na `main` | ignorados — a `main` tem a versão mais nova (a foto é de 29/11) |
| `deno.lock` (331 KB), `dev-8084b.log`, `package-lock.json`, `public/sw*.js` | ignorados — artefatos/lockfiles de estado local |

Nenhum arquivo de `src/` exclusivo da foto permaneceu útil: os 33 que aparecem como exclusivos
foram todos removidos da `main` de propósito e por PR (ex.: `feedback360Service` removido em
`f55c5db3c` como "duplicata morta do 360 que já roda em /feedback"; `CopilotAlertCard` removido em
`242c3a2f6` na limpeza de componentes duplicados). Restaurá-los seria regressão.

## Por que as refs foram apagadas

As duas refs `completo` eram alcançáveis por **nenhuma** branch, tag ou ref arquivo não-`completo`
(verificado com `git for-each-ref` sobre as 424 refs locais e `git ls-remote` sobre as 403 remotas),
e eram o único caminho para os dois blobs de `.env.local` com `VERCEL_OIDC_TOKEN` real. Depois do
`git gc --prune=now`, esses blobs deixam de existir no clone.