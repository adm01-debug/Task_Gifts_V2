# Onda 5: Completar o que ficou pela metade (E103 a E112)

Objetivo: Funções úteis que param no meio do caminho. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

Linha cheia = depende de; linha tracejada = espera a decisão do dono.

```mermaid
graph LR
  E104 --> E105
  E015 --> E107
  E107 --> E108
  E108 --> E109
  E061 --> E110
  E096 --> E110
  E109 --> E110
  E074 --> E121
  E122 --> E123
  E027 --> E124
  E124 --> E125
  E085 --> E126 & E127
  E079 --> E128
  E013 --> E130
  E126 --> E130
  E127 --> E130
  E129 --> E130
  D12{{D12}} -.-> E110
  D20{{D20}} -.-> E110
  D02{{D02}} -.-> E124 & E125
  D25{{D25}} -.-> E126 & E127 & E129 & E130
  D19{{D19}} -.-> E128
  resto[todas as etapas da onda] --> E131
```

### E103 — Usar a checagem única de papel nas funções de servidor

- **Rastreio:** P10-a (pendencias/10-2fa-sem-enforcement-no-servidor.md:94-96)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E104–E107
- **Objetivo de negócio:** Mesma regra de papel no banco e nas funções.
- **Tipo:** edge · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Item P10-a; detalhe no item da fonte, reconfirmar antes de mexer. admin-alerts e competency-alerts já usam has_role.
- **Escopo — fazer:**
  1. Criar em _shared um auxiliar único de checagem de papel que use a regra do banco com a sessão da pessoa.
  2. Trocar pelo auxiliar toda leitura direta de papel feita em nome de uma pessoa (rg user_roles supabase/functions).
  3. Cobrir com deno test: papel certo com e sem sessão verificada.
- **Escopo — NÃO fazer:** Não afetar chamada interna de rotina nem conta sem segundo fator.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/papelVerificado.ts` (⚠️ confirmar), `supabase/functions/*/index.ts` (⚠️ confirmar), `supabase/functions/_shared/papelVerificado_test.ts` (⚠️ confirmar).
- **Checklist de conclusão:**
  - [ ] deno test supabase/functions/_shared/papelVerificado_test.ts verde
  - [ ] rg "from\(.user_roles" supabase/functions só lista envio a destinatários e rotinas internas, com a lista na PR
  - [ ] reward-approval-review responde 200 em produção para a conta de administrador de teste
  - [ ] CI verde, PR mergeada e função publicada (run de deploy-edge-functions)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: P10-a → resolvido (E103)
- **Evidência a anexar:** Saída do deno test e códigos de resposta · **Rollback:** Reverter a PR e republicar as funções · **Se travar:** registrar o erro aqui e parar (regra 11).

### E104 — Preparar a mesma regra na leitura de dados da equipe pelo gestor

- **Rastreio:** P10-b (pendencias/10-2fa-sem-enforcement-no-servidor.md:94-96)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E103, E106–E108
- **Objetivo de negócio:** Avaliação e plano de desenvolvimento com a mesma proteção do resto.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Item P10-b; detalhe no item da fonte, reconfirmar antes de mexer. Base: 20261301200000 e scripts/db-tests/dois-fatores-admin.sql.
- **Escopo — fazer:**
  1. Listar as políticas vivas das quatro tabelas citadas no item.
  2. Criar migration que soma a checagem de sessão às políticas de leitura do gestor.
  3. Criar o .down.sql com as políticas atuais.
  4. Estender dois-fatores-admin.sql com os casos do gestor.
- **Escopo — NÃO fazer:** Não mudar o que o próprio colaborador lê dele mesmo; não aplicar ainda.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_leitura_de_gestor_verificada.sql`, `supabase/rollbacks/<nova>_leitura_de_gestor_verificada.down.sql`, `scripts/db-tests/dois-fatores-admin.sql`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Teste de banco: gestor sem segundo fator lê a equipe
  - [ ] Teste de banco: gestor com fator e sessão nova lê 0 linhas da equipe
  - [ ] Teste de banco: colaborador lê as próprias linhas nos dois casos
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E105
- **Evidência a anexar:** Saída do teste de banco · **Rollback:** Fechar a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E105 — Aplicar em produção a regra de leitura do gestor

- **Rastreio:** OBS-P10-01 (pendencias/10-2fa-sem-enforcement-no-servidor.md:94-96), P10-b (pendencias/10-2fa-sem-enforcement-no-servidor.md:94-96)
- **Onda / ordem:** onda 5 · depois de E104 · paralelizável com E103, E106–E108
- **Objetivo de negócio:** Proteção igual em todas as telas de gestão.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Ninguém fica trancado na hora da aplicação: user_two_factor tem 0 linhas em 31/12.
- **Escopo — fazer:**
  1. Aplicar por db-migrate.yml.
  2. Abrir /manager e /pdi com conta de gestor sem segundo fator.
- **Escopo — NÃO fazer:** Não ligar o segundo fator na conta de ninguém.
- **Arquivos/objetos esperados:** `.github/workflows/db-migrate.yml` (só executar).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] SELECT policyname FROM pg_policies das quatro tabelas mostra a condição nova
  - [ ] Gestor sem segundo fator vê o mesmo número de linhas de antes
  - [ ] Run do db-migrate com success e versão no ledger
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: P10-b, OBS-P10-01 → resolvido (E105)
- **Evidência a anexar:** Contagens antes e depois · **Rollback:** Aplicar o .down.sql · **Se travar:** registrar o erro aqui e parar (regra 11).

### E106 — Dar acesso a todas as metas a partir da home

- **Rastreio:** OBS-E02-10 (estado/02:86)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E103–E105, E107
- **Objetivo de negócio:** Quem tem mais de 5 metas consegue chegar às outras.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** GoalsWidget.tsx:224 corta em 5 com slice(0, 5) e não tem link para /goals. A contagem mensal de kudos já foi corrigida na #1172.
- **Escopo — fazer:**
  1. Botão "Ver todas (N)" para /goals quando houver mais de 5 metas ativas.
  2. Teste com 5 e com 6 metas.
- **Escopo — NÃO fazer:** Não mudar a ordem nem o limite de 5 metas do cartão.
- **Arquivos/objetos esperados:** `src/components/GoalsWidget.tsx`, `src/test/` (novo teste).
- **Checklist de conclusão:**
  - [ ] Teste: 6 metas ativas mostram "Ver todas (6)" e levam a /goals
  - [ ] Teste: 5 metas não mostram o botão
  - [ ] Bundle publicado contém "Ver todas ("
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02-10 → resolvido (E106)
- **Evidência a anexar:** PR e saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E107 — Editar, arquivar e excluir trilha

- **Rastreio:** OBS-E03-02 (estado/03:221-296), OBS-E03-45 (src/services/trailsService.ts:400)
- **Onda / ordem:** onda 5 · depois de E015 · paralelizável com E103–E106
- **Objetivo de negócio:** Erro de título, XP ou setor pode ser corrigido sem suporte técnico.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** updateTrail (trailsService.ts:409) e deleteTrail (:471) só têm hooks sem tela (useTrails.ts:250,263). Excluir apaga matrículas em cascata (trail_enrollments_trail_id_fkey CASCADE) e certifications_trail_id_fkey é RESTRICT.
- **Escopo — fazer:**
  1. Reaproveitar TrailFormDialog em modo edição (título, descrição, horas, setor, XP, moedas).
  2. Trilha com matrícula: oferecer só Arquivar (status archived).
  3. Rascunho sem matrícula: Excluir com ConfirmDialog e voltar a /trails.
  4. Tratar o erro de certificação vinculada com mensagem clara.
- **Escopo — NÃO fazer:** Não excluir trilha com matrícula; não alterar XP já creditado.
- **Arquivos/objetos esperados:** `src/components/trails/TrailFormDialog.tsx`, `src/pages/TrailDetail.tsx`, `src/hooks/useTrails.ts`.
- **Checklist de conclusão:**
  - [ ] `rg -ln "useDeleteTrail" src/pages src/components` devolve 1 ou mais
  - [ ] Teste vitest: com 1 matrícula, Excluir não aparece e Arquivar aparece
  - [ ] Em produção, título de trilha de teste alterado persiste após recarregar
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E03-02, OBS-E03-45 → resolvido (E107)
- **Evidência a anexar:** Captura da edição e do diálogo de exclusão · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E108 — Definir pré-requisitos de trilha na edição

- **Rastreio:** OBS-E03-03 (estado/03:221-296), OBS-E03-04 (estado/03:221-296)
- **Onda / ordem:** onda 5 · depois de E107 · paralelizável com E104, E105, E111, E112
- **Objetivo de negócio:** O gestor monta a ordem do aprendizado e o mapa de carreira ganha ligações.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** trail_prerequisites tem 0 linha e nenhuma tela grava (useTrails.ts:292,308 órfãos). LearningTrails.tsx:60-64 já bloqueia o cartão e TrailDependencyTree.tsx:36 já desenha. RLS: admin e gestor escrevem; UNIQUE e CHECK impedem repetição e auto-referência.
- **Escopo — fazer:**
  1. Na edição da trilha, seletor múltiplo com as trilhas publicadas.
  2. Salvar com useAddPrerequisite e useRemovePrerequisite (acrescentar onError no segundo).
  3. Recusar ciclo (A exige B e B exige A) com função pura em src/lib e teste.
- **Escopo — NÃO fazer:** Não criar pré-requisito de exemplo em produção.
- **Arquivos/objetos esperados:** `src/components/trails/TrailFormDialog.tsx`, `src/hooks/useTrails.ts`, `src/lib/trailAuthoring.ts`.
- **Checklist de conclusão:**
  - [ ] Teste vitest da função de ciclo: A→B→A recusado, A→B aceito
  - [ ] `rg -ln "useAddPrerequisite" src/components` devolve 1 ou mais
  - [ ] Em produção, com 2 trilhas de teste, a segunda aparece bloqueada até concluir a primeira
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E03-03, OBS-E03-04 → resolvido (E108)
- **Evidência a anexar:** Captura do cartão bloqueado e do mapa · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E109 — Preparar a conferência de trilha no servidor

- **Rastreio:** OBS-E03-46 (src/pages/LearningTrails.tsx:58)
- **Onda / ordem:** onda 5 · depois de E108 · paralelizável com E111–E114
- **Objetivo de negócio:** A ordem de treinamento vale de verdade, não só na tela.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** enroll_in_trail (origem em 20261245010000) é a função a ajustar; item OBS-E03-46, reconfirmar antes de mexer. Migration só entra por db-migrate.yml manual (workflow_dispatch).
- **Escopo — fazer:**
  1. Criar migration CREATE OR REPLACE de enroll_in_trail: exigir status published e pré-requisitos com completed_at; devolver reason trail_not_published ou missing_prerequisites.
  2. Traduzir os reasons em trailsService.enrollInTrail (:167).
  3. Testar em Postgres descartável.
  4. Escrever o .down.sql e deixar a PR aberta para a aprovação.
- **Escopo — NÃO fazer:** Não remover matrícula existente nem mudar grants.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>.sql`, `src/services/trailsService.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Postgres descartável: matrícula em rascunho devolve success=false; sem pré-requisito cumprido, idem; caso normal, true
  - [ ] PR aberta com o .down.sql e a saída do banco descartável; nada aplicado em produção
  - [ ] CI verde na PR; merge só na mesma janela de E110, porque a tela publicada depende do banco
  - [ ] Inventário: item segue aberto até E110
- **Evidência a anexar:** Saída dos 3 casos e da consulta em produção · **Rollback:** Reaplicar a versão anterior da função (guardar pg_get_functiondef antes) · **Se travar:** registrar o erro aqui e parar (regra 11).

### E110 — Aplicar em produção a sequência de dias, a conferência de trilha e a escala de níveis

- **Rastreio:** OBS-E03-46 (src/pages/LearningTrails.tsx:58), OBS-E03-47 (src/components/dashboard/DashboardHeader.tsx:217), P15-b (pendencias/15-backend-sem-ui.md:68-72)
- **Onda / ordem:** onda 5 · depois de E061, E096, E109 · paralelizável com E111–E114
- **Objetivo de negócio:** Sequência, ordem de treinamento e nível passam a valer de verdade.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D12; D20
- **Contexto mínimo:** Aplicação, pelo workflow db-migrate.yml (manual), das migrations preparadas em E109, E061 e E096. A que ainda esperar decisão fica de fora.
- **Escopo — fazer:**
  1. Rodar mode=check e conferir que só entram as migrations aprovadas.
  2. Rodar mode=apply na main.
  3. Conferir cada função viva e o efeito no dia seguinte.
- **Escopo — NÃO fazer:** Não aplicar migration sem aprovação; não preencher sequência retroativa.
- **Arquivos/objetos esperados:** `.github/workflows/db-migrate.yml` (só executar).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] `select prosrc ~ 'missing_prerequisites' from pg_proc where proname='enroll_in_trail'` = true
  - [ ] Um dia depois: `select count(*) from profiles where streak>0` ≥ 1
  - [ ] `select count(*) from profiles where best_streak<streak` = 0
  - [ ] `select xp_required from level_configs where level=2` igual ao valor da decisão
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: OBS-E03-46, OBS-E03-47, P15-b → resolvido (E110)
- **Evidência a anexar:** Link do run e saída das consultas · **Rollback:** Aplicar o .down.sql da migration que falhar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E111 — Editar guerra de departamentos ainda em rascunho

- **Rastreio:** E03-L115 (estado/03:115), OBS-E03-15 (estado/03:221-296)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E108–E110, E112
- **Objetivo de negócio:** Corrigir data, prêmio ou setor não obriga a cancelar e recriar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** DepartmentWarPage.tsx:411-433 só inicia ou cancela. departmentWarAdminService.update existe, mas não grava métricas nem departamentos; useUpdateDepartmentWar (useDepartmentWars.ts:145) é órfão. RLS: só admin.
- **Escopo — fazer:**
  1. Botão Editar no rascunho, abrindo DepartmentWarConfigDialog em modo edição com os valores atuais (sem renewWarWindow).
  2. Em update, recusar status diferente de draft e regravar department_war_metrics e department_war_departments.
  3. Chamar sync_department_war_headcount ao fim.
- **Escopo — NÃO fazer:** Não permitir edição com a guerra em andamento.
- **Arquivos/objetos esperados:** `src/components/war/DepartmentWarConfigDialog.tsx`, `src/pages/DepartmentWarPage.tsx`, `src/services/departmentWarAdminService.ts`.
- **Checklist de conclusão:**
  - [ ] Teste do serviço: guerra running devolve success=false
  - [ ] Teste do diálogo: abre com o título e as datas da guerra
  - [ ] Em produção, rascunho de teste com título trocado persiste e é cancelado em seguida
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L115, OBS-E03-15 → resolvido (E111)
- **Evidência a anexar:** Captura da edição e saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E112 — Validar IP e limites antes de gravar na segurança

- **Rastreio:** E03-L834 (estado/03:834)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E108–E111
- **Objetivo de negócio:** O administrador recebe aviso claro em vez de erro do banco.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** RateLimitRulesPanel.tsx:159,167,176 guardam parseInt direto; campo vazio vira NaN. BlockedIPsPanel.tsx:68 envia o texto digitado; a coluna é inet e recusa formato errado com mensagem técnica. Há 10 regras. Sai depois da etapa que retira o campo de duração (E048).
- **Escopo — fazer:**
  1. Schema zod: limites inteiros de 1 a 100000 e nome e rota obrigatórios.
  2. Schema de IPv4, IPv6 e faixa CIDR.
  3. Mostrar o erro no campo e desabilitar Salvar.
- **Escopo — NÃO fazer:** Não mudar regra existente nem a função do servidor.
- **Arquivos/objetos esperados:** `src/components/security/RateLimitRulesPanel.tsx`, `src/components/security/BlockedIPsPanel.tsx`, `src/lib/validations.ts`.
- **Checklist de conclusão:**
  - [ ] Teste vitest: 0, vazio e 1.5 são recusados; 60 passa
  - [ ] Teste vitest: 999.1.1.1 é recusado; 10.0.0.0/24 e ::1 passam
  - [ ] Em produção, IP inválido mostra aviso no campo e nenhuma requisição a blocked_ips sai
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L834 → resolvido (E112)
- **Evidência a anexar:** Captura do aviso · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).
