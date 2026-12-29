# Pendencias — .mcp.json versionado com segredo (risco #0)

Estado: **CODIGO FECHADO (2026-12-29); so a rotacao do token falta** — a rotacao e mudanca de infra/seguranca (regra 8)

## Causa
`.mcp.json` esta versionado no repo (`git ls-files .mcp.json`) e contem URL com token de 32 hex com acesso total ao Supabase (`supabase-eidsaqymo-mcp.adm01.workers.dev/<hex32>/mcp`). Qualquer pessoa com acesso ao repo tem o token do canal de administracao MCP do projeto.

## Impacto no negocio
Se o repo vazou ou e compartilhado, um atacante pode invocar o MCP Supabase e ler/alterar dados (economia, perfis, campanhas) sem passar pela RLS da API. E o risco de mais alta severidade da auditoria.

## Acao necessaria
1. Rotacionar o token do Worker (URL/MCP) que esta exposto.
2. Remover `.mcp.json` do controle de versao (`git rm --cached`) e adicionar `.mcp.json` ao `.gitignore`, mantendo o arquivo localmente (provisao via CAMPO de config do usuario).
3. Manter um `.mcp.example.json` sem segredo para documentar a configuracao.

## Por que nao feito nesta sessao
Remover `.mcp.json` e rotacionar segredo afeta a infratestrutura de automacao da fazenda (outros repos/agentes usam o mesmo padrao) e exige coordenacao com a equipe que opera o Worker. Nao posso rotacionar externamente o segredo. Regra 8.

## Solucao implementada (2026-11-28)
- .mcp.json saiu do indice (git rm --cached) e entrou no .gitignore; o arquivo continua no disco local do dono, entao o canal MCP segue funcionando para quem ja o tem.
- .mcp.example.json versionado, sem token, documenta o formato exigido.
- Guarda nova scripts/ci/check-mcp-secret.mjs + suite check-mcp-secret.unit.mjs (4 testes): falha se .mcp.json voltar a ser rastreado **ou** se qualquer arquivo rastreado contiver URL *-mcp.adm01.workers.dev/<hex>/mcp. Roda no job quality (.github/workflows/ci.yml) e esta registrada em scripts/automation.config.json.
- Registro em scripts/automation.config.json (id legacy-mcp-secret-guard); utomation.mjs doctor sem o achado script sem registro/gatilho.

## Revalidado em 2026-12-08

- `git ls-files | grep -i mcp` -> so `.mcp.example.json` e os scripts de guarda. `.mcp.json` nao esta no indice nem no disco do clone espelho, e `ls .mcp.json` falha.
- A guarda (`scripts/ci/check-mcp-secret.mjs`) roda no job `quality` e falha se o arquivo voltar a ser rastreado **ou** se qualquer arquivo rastreado tiver URL `*-mcp.adm01.workers.dev/<hex>/mcp`.
- Logo, **o unico risco remanescente e o token em si**, que segue valido no Worker enquanto nao for trocado. Nao verificavel por codigo.

## Pendente de acao humana (nao resolvivel por codigo)
- **Rotacionar o token do Worker.** O token saiu da ponta (HEAD) mas continua no historico do Git a partir de df2d2d5d; quem tem clone antigo ainda o possui. Enquanto nao for trocado no Worker, ele segue valido.
- Opcional: reescrever o historico (git filter-repo) se o repositorio ja foi compartilhado externamente.
## Fechamento do lado do repositorio (2026-12-29) — verificado

| Item | Prova |
| --- | --- |
| `.mcp.json` fora do controle de versao | `git ls-files .mcp.json` devolve vazio |
| Bloqueio para nao voltar | `.gitignore:58` contem `.mcp.json` |
| Configuracao documentada sem segredo | `.mcp.example.json` versionado |
| CI recusa o segredo voltar | job `quality` roda `scripts/ci/check-mcp-secret.mjs` (guarda GA02, com teste `check-mcp-secret.unit.mjs`) |

O que resta e **rotacionar o token** que ja circulou no historico (regra 8: segredo/infra, so o dono libera).
Ate a rotacao, tratar esse token como comprometido.
