# Auditoria de Estado — documentos de detalhe

Documento executivo: [`../../ESTADO_ATUAL.md`](../../ESTADO_ATUAL.md)

| # | Dimensão | Escopo medido (remedido 2026-12-13) |
|---|---|---|
| 01 | [Páginas e rotas](./01-paginas-e-rotas.md) | 89 páginas em `src/pages`, 91 `<Route>` em `App.tsx` |
| 02 | [Componentes](./02-componentes.md) | 503 arquivos em `src/components` (57 subpastas) |
| 03 | [Hooks, services e lib](./03-hooks-services-lib.md) | 152 hooks, 106 services |
| 04 | [Dados e runtime](./04-dados-e-runtime.md) | banco de produção, `VERIFICADO` |
| 05 | [Edge Functions](./05-edge-functions.md) | 22 funções Deno (+ `_shared`) |
| 06 | [Integrações](./06-integracoes.md) | terceiros, webhooks, filas |
| 07 | [Infra, CI e testes](./07-infra-ci-testes.md) | 7 workflows, 538 arquivos de teste |
| 08 | [Migrations](./08-migrations.md) | 350 arquivos SQL |
| 09 | [Validação e errata](./09-validacao-e-errata.md) | revisão adversarial da própria auditoria |
| — | [Anexo: citações inexistentes](./anexo-citacoes-inexistentes.md) | 81 caminhos citados que não existem |
| 23 | [Registro de liberações de banco](./23-registro-de-liberacoes-de-banco.md) | trilha permanente de DDL em produção: autor, PR, commit, motivo e prova |

**Legenda:** ✅ IMPLEMENTADO_TOTAL · 🟨 IMPLEMENTADO_PARCIAL · 🟦 SUGERIDO_OU_INICIADO · ⬛ MORTO_OU_ABANDONADO

Toda linha de evidência cita `arquivo:linha`, objeto de banco ou jobid de cron. As afirmações de
build/teste foram remedidas em 2026-12-13 com `node_modules` instalado: **567 arquivos / 5414 testes
verdes / 17 skipped**, lint com 0 erros. Produção foi acessada somente para leitura.
