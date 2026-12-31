# Preparação (E001 a E005)

Objetivo: Conferir o ponto de partida, as respostas do dono e os acessos. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

Linha cheia = depende de; linha tracejada = espera a decisão do dono.

```mermaid
graph LR
  E001 --> E003 & E004 & E005
```

### E001 — Conferir o que mudou na main desde o plano

- **Rastreio:** todos os IDs em aberto (matriz)
- **Onda / ordem:** preparação · depois de nenhuma · paralelizável com nenhuma
- **Objetivo de negócio:** Ninguém refaz o que já foi resolvido.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O plano foi conferido na main `2411c77f` (31/12/2026). O repositório recebeu cerca de 190 commits só entre 25 e 30/12.
- **Escopo — fazer:**
  1. Rodar `git diff --name-only 2411c77f..origin/main` e cruzar com "Arquivos esperados" das etapas.
  2. Marcar `🔄 revalidar` no CSV nas etapas tocadas.
  3. Listar as PRs abertas; a #1272 mexe em PesosDeTarefa e nas etapas E114, E161.
- **Escopo — NÃO fazer:** Não reauditar o sistema inteiro; não mudar código.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`.
- **Checklist de conclusão:**
  - [ ] CSV com a coluna status preenchida nas etapas tocadas
  - [ ] Lista de PRs abertas registrada com data
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Saída dos dois comandos · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).

### E002 — Registrar as respostas do dono às decisões

- **Rastreio:** os 72 IDs com decisão na matriz
- **Onda / ordem:** preparação · depois de E001 · paralelizável com nenhuma
- **Objetivo de negócio:** As etapas bloqueadas destravam de uma vez.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** São 33 decisões na seção 3 do plano. Cada uma já diz o que vale sem resposta.
- **Escopo — fazer:**
  1. Copiar para o CSV, por decisão, a resposta, quem respondeu e a data.
  2. Marcar ⛔ nas etapas que seguem sem resposta.
- **Escopo — NÃO fazer:** Não responder no lugar do dono.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`, `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`.
- **Checklist de conclusão:**
  - [ ] Toda etapa com decisão tem no CSV a resposta com data ou o status ⛔
  - [ ] PR mergeada na `main`
- **Evidência a anexar:** Diff do CSV · **Rollback:** reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E003 — Guardar o retrato de partida da produção

- **Rastreio:** todos os IDs em aberto (matriz)
- **Onda / ordem:** preparação · depois de E001 · paralelizável com nenhuma
- **Objetivo de negócio:** Dá para provar o antes e o depois.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Em 31/12: 423 migrations aplicadas = 423 arquivos, 8 contas, 38 rotinas ativas e 4 inativas, 1 falha de rotina em 3 dias.
- **Escopo — fazer:**
  1. Rodar só SELECT: contagem de linhas das tabelas citadas nos checklists, `cron.job`, falhas de `cron.job_run_details` e maior versão do ledger.
  2. Guardar só contagens num arquivo da pasta do plano.
- **Escopo — NÃO fazer:** Não ler nem registrar nome, e-mail, telefone ou segredo.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/retrato-inicial.md` (novo).
- **Checklist de conclusão:**
  - [ ] Arquivo com data, contagens e maior versão do ledger
  - [ ] `rg -c "@" docs/plano-execucao-2026-12-25/retrato-inicial.md` devolve 0
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** O próprio arquivo · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).

### E004 — Ensaiar o caminho das etapas R3

- **Rastreio:** IDs das etapas R3 (matriz)
- **Onda / ordem:** preparação · depois de E001 · paralelizável com nenhuma
- **Objetivo de negócio:** Mudança no banco só entra com volta pronta.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Migration entra só por `.github/workflows/db-migrate.yml` (manual, só na main). Provas de banco ficam em `scripts/db-tests/`.
- **Escopo — fazer:**
  1. Rodar db-migrate com mode=check.
  2. Rodar `scripts/db-tests/rodar.sh` em Postgres descartável.
  3. Conferir que `supabase/rollbacks/` tem o par das últimas migrations.
- **Escopo — NÃO fazer:** Não rodar mode=apply.
- **Arquivos/objetos esperados:** `.github/workflows/db-migrate.yml` (só executar), `scripts/db-tests/rodar.sh` (só executar).
- **Checklist de conclusão:**
  - [ ] Run do mode=check com conclusão success e pendentes = 0
  - [ ] `rodar.sh` termina com código 0
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Link do run e saída do script · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).

### E005 — Conferir acessos e os itens que não puderam ser verificados

- **Rastreio:** E02-L511, E02-L657, OBS-E02M-03, OBS-E02M-08, E05-L45, E05-L63, E05-L67, E06-L39, E06-L44, OBS-E08-01, OBS-E09-16, OBS-E09-18, P01-a, PR-12, G005, INC-02, INC-03, INC-04, ZAPP-04, ZAPP-05, AG-07, OBS-AG-01
- **Onda / ordem:** preparação · depois de E001 · paralelizável com nenhuma
- **Objetivo de negócio:** Nenhuma etapa para no meio por falta de acesso.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Estes itens não puderam ser provados na leitura de 31/12.
- **Escopo — fazer:**
  1. Confirmar por nome, sem ler valor: conta E2E, segredos do Actions, acesso à Vercel, ao Supabase e ao Sentry.
  2. Para cada item do rastreio, anotar se o acesso para provar existe.
- **Escopo — NÃO fazer:** Não pedir nem mostrar senha, token ou chave.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`.
- **Checklist de conclusão:**
  - [ ] Tabela acesso × etapas que dependem, com sim ou não
  - [ ] Etapas sem acesso marcadas ⛔ no CSV
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Tabela na PR · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).
