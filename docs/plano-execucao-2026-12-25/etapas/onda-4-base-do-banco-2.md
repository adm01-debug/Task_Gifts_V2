# Onda 4: Preparar a base do banco e dos dados (E091 a E102)

Objetivo: Regras, tabelas e cadastros de que as próximas ondas dependem. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E091 — Preparar a validade de certificado em meses de calendário

- **Rastreio:** E03-L516 (estado/03:516)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com nenhuma
- **Objetivo de negócio:** Certificado de 12 meses vence na mesma data do ano seguinte.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** certificado_ao_concluir_trilha soma validity_months*30 dias (20261301400000:46-47); certificationsService.ts:178 e :232 fazem igual na emissão manual e na renovação. 7 de 8 certificações têm validade; 0 certificados emitidos.
- **Escopo — fazer:**
  1. Migration: make_interval(months => validity_months) na função do gatilho.
  2. No serviço, usar addMonths do date-fns nas duas contas.
  3. PR aberta para o dono.
- **Escopo — NÃO fazer:** Não recalcular certificado já emitido.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>.sql`, `src/services/certificationsService.ts`, `src/test/certificationsService.test.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Postgres descartável: conclusão em 31/01 com 12 meses vence em 31/01 do ano seguinte
  - [ ] `rg -n "\* 30 \* 24" src/services/certificationsService.ts` vazio
  - [ ] CI verde na PR; merge só na mesma janela de E092, porque a tela publicada depende do banco
  - [ ] Inventário: item segue aberto até E092
- **Evidência a anexar:** Saída do script e do teste · **Rollback:** Fechar a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E092 — Aplicar em produção metas, feedback, quiz e validade

- **Rastreio:** OBS-SV-09, E03-L516, E03-L534, E03-L535, E03-L829
- **Onda / ordem:** onda 4 · depois de E088–E091 · paralelizável com E093
- **Objetivo de negócio:** As quatro regras passam a valer para todos.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Depende das migrations de E088 a E091 mergeadas. Entrada única: .github/workflows/db-migrate.yml, mode=check e depois apply.
- **Escopo — fazer:**
  1. Guardar pg_get_functiondef de certificado_ao_concluir_trilha e contar goals e feedback_responses.
  2. Rodar check e apply.
  3. Conferir as quatro regras por SELECT e com uma meta de teste.
- **Escopo — NÃO fazer:** Não alterar meta de colaborador real.
- **Arquivos/objetos esperados:** `.github/workflows/db-migrate.yml` (só execução).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Run do db-migrate com conclusão success
  - [ ] `select count(*) from pg_indexes where tablename='feedback_responses' and indexdef ilike '%unique%request_id%'` = 1
  - [ ] `select prosrc ~ 'months' from pg_proc where proname='certificado_ao_concluir_trilha'` = true
  - [ ] Meta de teste: mudar um resultado altera progress_percent e soma 1 em goal_updates
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: E03-L516, E03-L534, E03-L535, E03-L829, OBS-SV-09 → resolvido (E092)
- **Evidência a anexar:** Link do run e saída das consultas · **Rollback:** Remover gatilho, CHECK e índice por nova migration e reaplicar a função guardada · **Se travar:** registrar o erro aqui e parar (regra 11).

### E093 — Regerar os tipos do banco e tirar as conversões que os contornam

- **Rastreio:** F190-A7 (planos/PLANO-190-ETAPAS-FRONTEND.md:7273)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E087, E092, E095, E096
- **Objetivo de negócio:** Coluna errada quebra no CI, não com o usuário.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Faltam 14 tabelas em types.ts: colaborador_grupo_suprimento, colaboradores_sem_conta, cron_job_watch_baseline, entity_versions, evento_inbox, registros_excluidos, tarefa_evento_estado, tarefa_penalidade_aplicada, two_factor_sessions, ux_events, ux_feedback, ux_flow_events, zapp_grupos_trabalho, zapp_mensagens. Há 9 "supabase as any/unknown" e 30 "as never".
- **Escopo — fazer:**
  1. Gerar types.ts de produção (ferramenta do Supabase).
  2. Tirar "supabase as any" de campaignImport, pushSubscription, pushHistory, teamChallenges, campaignTeams, opinions, salesCampaigns, zappMensagens e CampaignProgressChart.
  3. Tirar "as never" de WebhooksAdmin, BulkRotateDialog, EditWebhookDialog e serviços ux_*.
- **Escopo — NÃO fazer:** Não editar types.ts à mão; não mudar lógica. Divergência real de tipo vira nota na PR.
- **Arquivos/objetos esperados:** `src/integrations/supabase/types.ts`, `src/services/` (9 arquivos citados), `src/components/webhooks/EditWebhookDialog.tsx`, `src/pages/WebhooksAdmin.tsx`.
- **Checklist de conclusão:**
  - [ ] rg "supabase as (any|unknown)" src --glob "!*.test.*" retorna 0
  - [ ] rg -c "ux_events: \{" src/integrations/supabase/types.ts retorna 1
  - [ ] bun run typecheck sai com 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A7 → resolvido (E093)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E094 — Preparar o ajuste de política das tabelas de configuração

- **Rastreio:** OBS-E04-01 (estado/04:238-241)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com nenhuma
- **Objetivo de negócio:** Configuração interna fica no padrão pedido na auditoria.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Item OBS-E04-01: detalhe com o dono, fora do repositório público; reconfirmar no banco antes de mexer. As telas que leem essas tabelas exigem login (geoBlockingService.ts:49-131, rbacService.ts:213) e verify-ip usa a chave de serviço.
- **Escopo — fazer:**
  1. Listar as políticas atuais das tabelas citadas na fonte e quem as lê no front e nas funções.
  2. Escrever migration que aplica, tabela a tabela, o que a fonte pede.
  3. Incluir o SQL de volta no comentário.
  4. Teste de contrato e um caso por tabela em src/test/rls.test.ts.
- **Escopo — NÃO fazer:** Não aplicar; não mexer nas tabelas de catálogo (conquistas, ligas, níveis) nem na escrita.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo), `src/test/rls.test.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] db-migrate.yml mode=check verde na PR
  - [ ] Em Postgres descartável, usuário logado lê todas as linhas e os casos novos de rls.test.ts passam
  - [ ] A tela de login abre sem pedir nenhuma dessas tabelas
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E095
- **Evidência a anexar:** PR com a migration, a lista de leitores e a saída do teste · **Rollback:** Fechar a PR sem aplicar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E095 — Aplicar em produção o ajuste de política de configuração

- **Rastreio:** OBS-E04-02 (estado/04:238-241), OBS-E04-01 (estado/04:238-241)
- **Onda / ordem:** onda 4 · depois de E094 · paralelizável com E093
- **Objetivo de negócio:** Configuração interna fica no padrão pedido na auditoria.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Depende da migration da etapa anterior mesclada. O apply é feito por db-migrate.yml na main (a PR #1253 recusa fora dela). Ledger em 31/12: 423 = 423.
- **Escopo — fazer:**
  1. Rodar db-migrate.yml mode=apply na main.
  2. Repetir a consulta de políticas da fonte e rodar src/test/rls.test.ts contra produção.
  3. Entrar com a conta E2E e abrir /admin de segurança e de permissões.
- **Escopo — NÃO fazer:** Não aplicar por SQL avulso, que não registra a versão no ledger.
- **Arquivos/objetos esperados:** `docs/estado/04-dados-e-runtime.md`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Ledger tem a versão nova e nº de versões = nº de arquivos
  - [ ] rls.test.ts passa com RLS_TESTS_REQUIRED=1, incluídos os casos novos
  - [ ] Telas de segurança e permissões carregam com a conta admin de teste
  - [ ] Run do db-migrate com success e versão no ledger
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E04-01, OBS-E04-02 → resolvido (E095)
- **Evidência a anexar:** Saída das consultas antes e depois · **Rollback:** Aplicar a migration de volta preparada na etapa anterior · **Se travar:** registrar o erro aqui e parar (regra 11).

### E096 — Preparar uma escala única de níveis

- **Rastreio:** P15-b (pendencias/15-backend-sem-ui.md:68-72)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E093
- **Objetivo de negócio:** A pessoa sobe de nível no ritmo que o cadastro mostra.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D20
- **Contexto mínimo:** level_configs pede 100 XP para o nível 2 e 300 para o 3; o servidor e src/lib/niveis.ts:5-7 usam 1.000 XP por nível.
- **Escopo — fazer:**
  1. Com a opção (A): migration que ajusta level_configs.xp_required para (nível − 1) × 1.000.
  2. Com a opção (B): listar as funções que calculam nível, trocar pela tabela e simular o efeito nos 8 perfis.
  3. Escrever o .down.sql com os valores atuais e deixar a PR aberta.
- **Escopo — NÃO fazer:** Não recalcular nível de ninguém nesta etapa; não creditar XP.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>.sql`, `supabase/rollbacks/<nova>.down.sql`, `src/lib/niveis.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Em banco descartável, o nível pela tabela é igual ao da fórmula para 0, 999, 1.000 e 5.000 XP
  - [ ] Tabela na PR com o nível de cada perfil antes e depois, sem nome de pessoa
  - [ ] CI verde na PR; merge só na mesma janela de E110, porque a tela publicada depende do banco
  - [ ] Inventário: item segue aberto até E110
- **Evidência a anexar:** Saída do banco descartável · **Rollback:** Fechar a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E097 — Reunir as metas dos painéis num arquivo só

- **Rastreio:** OBS-E02-04 (estado/02:406), OBS-E02M-13 (estado/02:1027)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E081, E082, E086, E087
- **Objetivo de negócio:** O mesmo indicador tem a mesma meta em toda tela.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D21
- **Contexto mínimo:** Cerca de 30 metas fixas em BIDashboard, ExecutiveDashboard e BITrainingTab; Nível 5+ vale 50 no BI (:80 e :176) e 20 no executivo (:53).
- **Escopo — fazer:**
  1. Criar src/lib/metasDosPaineis.ts com chave, valor e unidade.
  2. Consumir nas três telas e nos rótulos dos objetivos.
  3. Nível 5+: usar 20 nas duas até a decisão D21.
  4. Teste que as duas telas leem a mesma chave.
- **Escopo — NÃO fazer:** Não criar tabela nesta etapa.
- **Arquivos/objetos esperados:** `src/lib/metasDosPaineis.ts` (novo), `src/pages/BIDashboard.tsx`, `src/pages/ExecutiveDashboard.tsx`, `src/components/bi/BITrainingTab.tsx`.
- **Checklist de conclusão:**
  - [ ] rg "target: [0-9]|target=\{[0-9]|meta: [0-9]" src/pages/BIDashboard.tsx src/pages/ExecutiveDashboard.tsx = 0
  - [ ] Teste novo passa
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02-04, OBS-E02M-13 → resolvido (E097)
- **Evidência a anexar:** PR e saída do rg · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E098 — Preparar a limpeza das referências de mercado incompatíveis

- **Rastreio:** OBS-E02M-06 (estado/02:628)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com nenhuma
- **Objetivo de negócio:** Nenhum número de mercado sem fonte chega ao diagnóstico.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D22
- **Contexto mínimo:** climate_benchmarks tem 20 linhas (region=brazil, general/technology, 2024-Q4, escala 62–80) gravadas por 20261243000000_reconcilia_catalogo_perdido.sql:292; a RPC usa region=BR, setor geral e escala 0–10. Nenhuma fonte é citada.
- **Escopo — fazer:**
  1. Criar migration que apaga só as 20 linhas (region=brazil e period=2024-Q4) e adiciona CHECK de escala 0–10 e coluna source text.
  2. Se o dono entregar números com fonte (opção B), inserir com region=BR e source preenchido.
  3. Escrever teste em scripts/db-tests.
- **Escopo — NÃO fazer:** Não aplicar em produção nesta etapa; não inventar valor.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_benchmark_com_fonte.sql`, `scripts/db-tests/benchmark-com-fonte.sql` (novo).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Em Postgres descartável, após a migration: count(*) de region=brazil = 0
  - [ ] INSERT com average_score=72 falha pelo CHECK (código 23514)
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E099
- **Evidência a anexar:** Log do teste e link da PR · **Rollback:** Fechar a PR sem aplicar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E099 — Aplicar em produção a limpeza das referências de mercado

- **Rastreio:** OBS-E02M-07 (estado/02:628), OBS-E02M-06 (estado/02:628)
- **Onda / ordem:** onda 4 · depois de E098 · paralelizável com nenhuma
- **Objetivo de negócio:** Diagnóstico de clima livre de comparação falsa.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D22
- **Contexto mínimo:** Migration preparada em E098. Em 31/12 climate_benchmarks tinha 20 linhas e engagement_answers 0.
- **Escopo — fazer:**
  1. Exportar as linhas atuais para o registro da execução.
  2. Aplicar a migration pelo fluxo do repositório.
  3. Rodar as consultas da lista.
- **Escopo — NÃO fazer:** Não tocar em outras tabelas de clima.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_benchmark_com_fonte.sql`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] `select count(*) from climate_benchmarks where region='brazil'` = 0
  - [ ] `select count(*) from climate_benchmarks where source is null` = 0
  - [ ] /engajamento/diagnostico abre sem erro com o usuário E2E
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: OBS-E02M-06, OBS-E02M-07 → resolvido (E099)
- **Evidência a anexar:** Resultado das consultas antes e depois · **Rollback:** Reinserir as linhas exportadas e remover o CHECK e a coluna · **Se travar:** registrar o erro aqui e parar (regra 11).

### E100 — Ligar cada pessoa ao seu departamento e cargo

- **Rastreio:** E02-L671 (estado/02:671), OBS-E02M-22 (estado/02:648)
- **Onda / ordem:** onda 4 · depois de E077 · paralelizável com E086–E089
- **Objetivo de negócio:** Guerra, chefão, clima por área e sucessão passam a ter quem contar.
- **Tipo:** operação · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D23
- **Contexto mínimo:** Em 31/12: 8 perfis, team_members=1, user_positions=0, 8 departamentos e 10 cargos. submit_engagement_answer, filtros de gestor e sucessão leem essas ligações. Telas: /admin (usuários e cargos), PositionsManager.tsx:126.
- **Escopo — fazer:**
  1. Receber do dono a lista pessoa → departamento → cargo.
  2. Cadastrar pela tela do admin, sem SQL.
  3. Conferir se há perfil de teste e deixá-lo fora.
- **Escopo — NÃO fazer:** Não criar departamento ou cargo novo; não escrever nome em PR ou documento.
- **Arquivos/objetos esperados:** nenhum arquivo: cadastro pela tela.
- **Checklist de conclusão:**
  - [ ] `select count(distinct user_id) from team_members` = nº de pessoas da lista aprovada
  - [ ] `select count(distinct user_id) from user_positions where is_primary` = o mesmo número
  - [ ] /manager filtrado por um departamento lista ao menos 1 pessoa
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: E02-L671, OBS-E02M-22 → resolvido (E100)
- **Evidência a anexar:** Só as contagens antes/depois · **Rollback:** Desfazer pela mesma tela as ligações criadas · **Se travar:** registrar o erro aqui e parar (regra 11).

### E101 — Conferir por nome as variáveis guardadas no projeto do Vercel

- **Rastreio:** AG-07 (docs/agentes/vercel-deploy.md:58-67)
- **Onda / ordem:** onda 4 · depois de E001–E005 · paralelizável com E087–E090
- **Objetivo de negócio:** Saber o que está guardado sem uso antes de retirar.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D24
- **Contexto mínimo:** Item AG-07, medido em 08/11; detalhe no item da fonte. O front lê só cinco nomes (vercel-deploy.md:48-49).
- **Escopo — fazer:**
  1. Listar só nomes e ambientes das variáveis, sem pedir valor.
  2. Cruzar com o que src/, vite.config.ts e scripts leem.
  3. Separar as que não têm leitor e a integração de origem.
- **Escopo — NÃO fazer:** Não ler, copiar nem apagar valor.
- **Arquivos/objetos esperados:** `docs/agentes/vercel-deploy.md`.
- **Checklist de conclusão:**
  - [ ] Tabela com nome, ambiente e leitor para 100% das variáveis
  - [ ] Contagem das sem leitor registrada no documento
  - [ ] Resultado registrado no plano e decisão de fluxo: provou, fecha; não provou, item novo com a causa
  - [ ] Inventário atualizado: AG-07 → resolvido (E101)
- **Evidência a anexar:** Tabela de nomes no documento · **Rollback:** Não há mudança a desfazer · **Se travar:** registrar o erro aqui e parar (regra 11).

### E102 — Verificar em produção a onda 4

- **Rastreio:** todos os IDs fechados na onda 4 (23, ver matriz)
- **Onda / ordem:** onda 4 · depois de todas as etapas da onda · paralelizável com nenhuma
- **Objetivo de negócio:** Preparar a base do banco e dos dados, com prova.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Evidências nas etapas da onda. Comparar com docs/plano-execucao-2026-12-25/retrato-inicial.md.
- **Escopo — fazer:**
  1. Repetir em produção os itens de checklist que falam de produção nas etapas da onda.
  2. Anotar o que ficou ⛔ e por qual decisão.
- **Escopo — NÃO fazer:** Não corrigir o que reprovar: reabrir a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`.
- **Checklist de conclusão:**
  - [ ] Etapas E081 a E101: cada uma ✅ ou ⛔ com a decisão que falta
  - [ ] Uma evidência de produção por etapa que mudou comportamento
  - [ ] `select count(*) from cron.job_run_details where status='failed' and start_time>now()-interval '24 hours'` não maior que no retrato inicial
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Tabela etapa × evidência · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).
