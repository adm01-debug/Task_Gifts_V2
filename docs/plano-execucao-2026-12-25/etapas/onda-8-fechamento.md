# Fechamento (E191 a E200)

Objetivo: Provar o que fechou, corrigir os documentos e prestar contas. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

Linha cheia = depende de; linha tracejada = espera a decisão do dono.

```mermaid
graph LR
  E036 --> E191
  E067 --> E191
  E080 --> E191
  E102 --> E191
  E131 --> E191
  E154 --> E191
  E190 --> E191
  E002 --> E192
  E191 --> E192 & E193 & E194 & E195 & E196 & E199
  E194 --> E197 & E198
  E195 --> E197 & E198
  E193 --> E198
  E196 --> E198
  E192 --> E200
  E197 --> E200
  E198 --> E200
  E199 --> E200
```

### E191 — Conferir a matriz: todo ID com destino

- **Rastreio:** todos os IDs em aberto (matriz)
- **Onda / ordem:** fechamento · depois de E036, E067, E080, E102, E131, E154, E190 · paralelizável com nenhuma
- **Objetivo de negócio:** Nada da auditoria fica sem resposta.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A matriz abre com 364 IDs em aberto.
- **Escopo — fazer:**
  1. Preencher por ID: resolvido, bloqueado ou descartado, com etapa e prova.
- **Escopo — NÃO fazer:** Não fechar ID sem prova.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/MATRIZ_RASTREABILIDADE.md`.
- **Checklist de conclusão:**
  - [ ] 0 ID em aberto sem destino na matriz
  - [ ] Cada descarte tem motivo e quem decidiu
  - [ ] PR mergeada na `main`
- **Evidência a anexar:** Diff da matriz · **Rollback:** reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E192 — Registrar o destino das decisões que não pedem obra

- **Rastreio:** OBS-E02M-01, OBS-E09-17, P15-a
- **Onda / ordem:** fechamento · depois de E002, E191 · paralelizável com nenhuma
- **Objetivo de negócio:** As três perguntas em aberto ficam respondidas por escrito.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D31; D33; D32
- **Contexto mínimo:** Itens que hoje dependem só da palavra do dono: mínimo de respostas no clima, competências por cargo e rodada de usabilidade.
- **Escopo — fazer:**
  1. Escrever a resposta, a data e a condição para reabrir no documento de origem de cada item.
  2. Se a resposta pedir obra, abrir item novo no inventário.
- **Escopo — NÃO fazer:** Não construir nada nesta etapa.
- **Arquivos/objetos esperados:** `docs/pendencias/15-backend-sem-ui.md`, `docs/estado/09-validacao-e-errata.md`, `docs/estado/02-componentes.md`.
- **Checklist de conclusão:**
  - [ ] Os 3 documentos citam a decisão com data
  - [ ] `git diff --stat` só com docs/
  - [ ] PR mergeada na `main`
- **Evidência a anexar:** Diff da PR · **Rollback:** reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E193 — Reauditar só o que mudou: telas do colaborador e painéis

- **Rastreio:** IDs fechados nas ondas 1 e 2 (89, ver matriz)
- **Onda / ordem:** fechamento · depois de E191 · paralelizável com E194–E196
- **Objetivo de negócio:** Confirmar que o que fechou continua fechado.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Itens fechados na(s) onda(s) 1 e 2. Agente diferente de quem executou.
- **Escopo — fazer:**
  1. Abrir a linha de origem de cada ID e reconferir a prova no código e em produção de hoje.
  2. Reabrir no CSV a etapa cuja prova não se repetir.
- **Escopo — NÃO fazer:** Não procurar item novo; achado novo vai para "Achados fora de escopo".
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/reauditoria-193.md` (novo).
- **Checklist de conclusão:**
  - [ ] Tabela com 1 linha por ID: prova de hoje e resultado
  - [ ] Etapas reabertas listadas, ou a palavra "nenhuma"
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** O próprio arquivo · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).

### E194 — Reauditar só o que mudou: rotinas, integrações e base do banco

- **Rastreio:** IDs fechados nas ondas 3 e 4 (51, ver matriz)
- **Onda / ordem:** fechamento · depois de E191 · paralelizável com E193, E195, E196
- **Objetivo de negócio:** Confirmar que o que fechou continua fechado.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Itens fechados na(s) onda(s) 3 e 4. Agente diferente de quem executou.
- **Escopo — fazer:**
  1. Abrir a linha de origem de cada ID e reconferir a prova no código e em produção de hoje.
  2. Reabrir no CSV a etapa cuja prova não se repetir.
- **Escopo — NÃO fazer:** Não procurar item novo; achado novo vai para "Achados fora de escopo".
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/reauditoria-194.md` (novo).
- **Checklist de conclusão:**
  - [ ] Tabela com 1 linha por ID: prova de hoje e resultado
  - [ ] Etapas reabertas listadas, ou a palavra "nenhuma"
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** O próprio arquivo · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).

### E195 — Reauditar só o que mudou: funções completadas e código retirado

- **Rastreio:** IDs fechados nas ondas 5 e 6 (114, ver matriz)
- **Onda / ordem:** fechamento · depois de E191 · paralelizável com E193, E194, E196
- **Objetivo de negócio:** Confirmar que o que fechou continua fechado.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Itens fechados na(s) onda(s) 5 e 6. Agente diferente de quem executou.
- **Escopo — fazer:**
  1. Abrir a linha de origem de cada ID e reconferir a prova no código e em produção de hoje.
  2. Reabrir no CSV a etapa cuja prova não se repetir.
- **Escopo — NÃO fazer:** Não procurar item novo; achado novo vai para "Achados fora de escopo".
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/reauditoria-195.md` (novo).
- **Checklist de conclusão:**
  - [ ] Tabela com 1 linha por ID: prova de hoje e resultado
  - [ ] Etapas reabertas listadas, ou a palavra "nenhuma"
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** O próprio arquivo · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).

### E196 — Reauditar só o que mudou: limpeza, testes e documentos

- **Rastreio:** IDs fechados na onda 7 (107, ver matriz)
- **Onda / ordem:** fechamento · depois de E191 · paralelizável com E193–E195
- **Objetivo de negócio:** Confirmar que o que fechou continua fechado.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Itens fechados na(s) onda(s) 7. Agente diferente de quem executou.
- **Escopo — fazer:**
  1. Abrir a linha de origem de cada ID e reconferir a prova no código e em produção de hoje.
  2. Reabrir no CSV a etapa cuja prova não se repetir.
- **Escopo — NÃO fazer:** Não procurar item novo; achado novo vai para "Achados fora de escopo".
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/reauditoria-196.md` (novo).
- **Checklist de conclusão:**
  - [ ] Tabela com 1 linha por ID: prova de hoje e resultado
  - [ ] Etapas reabertas listadas, ou a palavra "nenhuma"
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** O próprio arquivo · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).

### E197 — Conferir banco, rotinas e volta depois de todas as aplicações

- **Rastreio:** IDs das etapas R3 (matriz)
- **Onda / ordem:** fechamento · depois de E194, E195 · paralelizável com nenhuma
- **Objetivo de negócio:** Produção e repositório contam a mesma história.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Compara com o retrato guardado em E003.
- **Escopo — fazer:**
  1. SELECT do ledger, das rotinas e das falhas de 7 dias.
  2. Conferir que cada migration do plano tem o par em supabase/rollbacks/.
- **Escopo — NÃO fazer:** Só SELECT.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/reauditoria-197.md` (novo).
- **Checklist de conclusão:**
  - [ ] Nº de versões no ledger = nº de arquivos em supabase/migrations
  - [ ] Toda migration citada no CSV tem .down.sql
  - [ ] Falhas de rotina em 7 dias listadas por nome da rotina
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Saída das consultas · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).

### E198 — Levar o resultado para ESTADO_ATUAL.md e o índice da auditoria

- **Rastreio:** ORD-21, EA-16, EA-17, RESG-04
- **Onda / ordem:** fechamento · depois de E193–E196 · paralelizável com nenhuma
- **Objetivo de negócio:** O próximo agente parte do estado certo.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** ESTADO_ATUAL.md e docs/estado/README.md são a porta de entrada dos agentes.
- **Escopo — fazer:**
  1. Atualizar as contagens e os itens que este plano fechou.
  2. Apontar para a pasta do plano.
- **Escopo — NÃO fazer:** Não reescrever o histórico.
- **Arquivos/objetos esperados:** `ESTADO_ATUAL.md`, `docs/estado/README.md`.
- **Checklist de conclusão:**
  - [ ] Os dois arquivos citam a data e os números da reauditoria
  - [ ] `git diff --stat` só com documentos
  - [ ] PR mergeada na `main`
- **Evidência a anexar:** Diff da PR · **Rollback:** reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E199 — Encerrar PRs e ramos do plano

- **Rastreio:** todos os IDs em aberto (matriz)
- **Onda / ordem:** fechamento · depois de E191 · paralelizável com nenhuma
- **Objetivo de negócio:** Nenhum trabalho fica perdido em ramo esquecido.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Os ramos do plano levam a marca `P200` no nome.
- **Escopo — fazer:**
  1. Listar PRs e ramos com `P200`.
  2. PR aberta sem dono: comentar o motivo e deixar para o autor; ramo já mergeado: apagar só o próprio.
- **Escopo — NÃO fazer:** Não apagar nem mergear ramo de outro agente.
- **Arquivos/objetos esperados:** nenhum arquivo: ação no GitHub.
- **Checklist de conclusão:**
  - [ ] 0 PR `P200` aberta sem motivo escrito
  - [ ] Lista dos ramos restantes com o motivo
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Lista com links · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).

### E200 — Entregar o relatório final de cobertura ao dono

- **Rastreio:** todos os IDs em aberto (matriz)
- **Onda / ordem:** fechamento · depois de E192, E197–E199 · paralelizável com nenhuma
- **Objetivo de negócio:** O dono sabe o que foi feito, o que falta e por quê.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Fecha o plano.
- **Escopo — fazer:**
  1. Escrever em até 1 página: o que mudou para a equipe, o que ficou bloqueado e por qual decisão, e a contagem por situação.
  2. Marcar o plano como encerrado no topo.
- **Escopo — NÃO fazer:** Não anunciar como feito o que está `não verificado`.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/RELATORIO_FINAL.md` (novo), `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`.
- **Checklist de conclusão:**
  - [ ] Resolvidos + bloqueados + descartados = 364
  - [ ] Cada item bloqueado cita a decisão ou o erro
  - [ ] PR mergeada na `main`
- **Evidência a anexar:** O próprio arquivo · **Rollback:** reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).
