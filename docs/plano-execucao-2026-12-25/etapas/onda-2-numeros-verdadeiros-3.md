# Onda 2: Mostrar só número verdadeiro (E057 a E067)

Objetivo: Painéis e avisos que hoje exibem zero, risco ou média sem dado por trás. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E057 — Fazer falha de leitura em comentários, reações, perfis e permissões aparecer

- **Rastreio:** OBS-E09-13 (estado/09:631), OBS-BK-06 (planos/PLANO-190-ETAPAS-FRONTEND.md:7275)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E054–E056, E058
- **Objetivo de negócio:** Admin não vê "sem permissões" quando a consulta falhou.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Devolvem vazio no erro: activityCommentsService.ts:47,69, activityReactionsService.ts:66, profilesService.ts:104,135,156 e rbacService.ts:87,105,395. ActivityComments.tsx:62-81 apaga na hora e o desfazer cria outro comentário com id e data novos.
- **Escopo — fazer:**
  1. Registrar e relançar nesses pontos; manter null só para "não existe".
  2. Em RBAC e comentários, mostrar erro com nova tentativa.
  3. No comentário, esconder da lista e só apagar no banco ao fim do prazo do desfazer, como em useExclusaoAdiadaDeNotificacoes.
- **Escopo — NÃO fazer:** Não mudar quem acessa o quê; em erro de permissão, negar como hoje.
- **Arquivos/objetos esperados:** `src/services/activityCommentsService.ts`, `src/services/activityReactionsService.ts`, `src/services/profilesService.ts`, `src/services/rbacService.ts`, `src/components/ActivityComments.tsx`.
- **Checklist de conclusão:**
  - [ ] Teste: rbacService com erro rejeita e a rota protegida continua negada
  - [ ] Teste: desfazer comentário não chama insert nem delete
  - [ ] Teste: passado o prazo, delete é chamado 1 vez
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E09-13, OBS-BK-06 → resolvido (E057)
- **Evidência a anexar:** Saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E058 — Corrigir "último acesso" e o dia de Brasília nos alertas do admin

- **Rastreio:** E05-L44 (estado/05:44)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E054–E057
- **Objetivo de negócio:** Alerta de inativos passa a citar quem de fato não entrou.
- **Tipo:** edge · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** admin-alerts/index.ts:57-58 filtra profiles.updated_at, que muda quando o perfil é editado ou ganha XP. profiles.last_access_at é gravado desde a migration 20261266000000. :108 calcula "hoje" em UTC. :1 importa xhr sem uso.
- **Escopo — fazer:**
  1. Trocar o filtro para last_access_at anterior a 7 dias OU nulo com created_at anterior a 7 dias.
  2. Separar na mensagem "nunca entrou" de "não entra há 7 dias".
  3. Calcular o dia em America/Sao_Paulo.
  4. Remover o import do xhr.
  5. Teste Deno da função pura que monta os dois grupos.
- **Escopo — NÃO fazer:** Não mudar as outras 6 regras nem o formato da resposta lido por useAdminAlerts.ts.
- **Arquivos/objetos esperados:** `supabase/functions/admin-alerts/index.ts`, `supabase/functions/admin-alerts/index_test.ts` (⚠️ confirmar).
- **Checklist de conclusão:**
  - [ ] deno test do arquivo novo verde, com caso 21:30 de Brasília
  - [ ] rg "updated_at|deno.land/x/xhr" em admin-alerts/index.ts devolve 0
  - [ ] Em produção, o total do alerta é igual ao SELECT count(*) em profiles com a mesma regra
  - [ ] CI verde, PR mergeada e função publicada (run de deploy-edge-functions)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E05-L44 → resolvido (E058)
- **Evidência a anexar:** Número do painel ao lado do número do SELECT · **Rollback:** Reverter a PR; o deploy republica a versão anterior · **Se travar:** registrar o erro aqui e parar (regra 11).

### E059 — Deixar um só caminho de despacho por alerta crítico

- **Rastreio:** E05-L51 (estado/05:51), E05-L59 (estado/05:59)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E060–E063
- **Objetivo de negócio:** Admin recebe um aviso por alerta, não dois.
- **Tipo:** edge · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O gatilho trg_security_alerts_dispatch_critical chama dispatch-critical-alert em todo INSERT com severity high ou critical. burn-rate-monitor/index.ts:79 e error-budget-monitor/index.ts:131-133 chamam de novo após o mesmo INSERT. dispatch-critical-alert/index.ts:108 insere em notifications sem deduplicar.
- **Escopo — fazer:**
  1. Remover a chamada direta dos dois monitores e deixar o gatilho como único caminho.
  2. Em dispatch-critical-alert, não inserir se já houver notificação do mesmo alert_id para o admin.
  3. Teste Deno: duas chamadas com o mesmo alert_id geram 1 notificação por admin.
- **Escopo — NÃO fazer:** Não mudar limiares, severidade nem o gatilho do banco; não criar alerta falso em produção.
- **Arquivos/objetos esperados:** `supabase/functions/burn-rate-monitor/index.ts`, `supabase/functions/error-budget-monitor/index.ts`, `supabase/functions/dispatch-critical-alert/index.ts`.
- **Checklist de conclusão:**
  - [ ] rg "dispatch-critical-alert" nos dois monitores não acha invoke nem fetch
  - [ ] deno test do caso repetido verde
  - [ ] Após o deploy, net._http_response dos crons #31 e #32 segue 200
  - [ ] CI verde, PR mergeada e função publicada (run de deploy-edge-functions)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E05-L51, E05-L59 → resolvido (E059)
- **Evidência a anexar:** Saída do teste e consulta das respostas HTTP após o deploy · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E060 — Ler o eNPS interno no executivo e tirar da frente o que não tem fonte

- **Rastreio:** E01-L70 (estado/01:70)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E059, E062–E064
- **Objetivo de negócio:** Diretoria abre o painel vendo números que existem.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D11
- **Contexto mínimo:** ExecutiveDashboard.tsx:43-51: ROI, contratação, turnover, absenteísmo e eNPS null; a aba padrão é "financial" (:133), toda "Não disponível"; :180 lista "ROI gamificação > 200%" como objetivo. eNPS existe em enpsService (RPC calculate_enps_score; 0 pesquisas hoje).
- **Escopo — fazer:**
  1. Ler a última pesquisa eNPS encerrada com respostas e preencher valor, promotores, neutros e detratores.
  2. Aba inicial: Pessoas.
  3. Reunir os 5 indicadores sem fonte num bloco único "Dependem de integração (RH e Financeiro)".
  4. Tirar dos objetivos os itens sem valor.
- **Escopo — NÃO fazer:** Não estimar valor. Integração externa só após D11.
- **Arquivos/objetos esperados:** `src/pages/ExecutiveDashboard.tsx`, `src/hooks/useENPS.ts`, `src/test/` (novo teste).
- **Checklist de conclusão:**
  - [ ] Teste: com pesquisa encerrada de 10 respostas, o cartão mostra o número da RPC
  - [ ] Teste: sem pesquisa, "Sem pesquisa encerrada"
  - [ ] rg "defaultValue=\"financial\"" src/pages/ExecutiveDashboard.tsx = 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E01-L70 → resolvido (E060)
- **Evidência a anexar:** PR e saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E061 — Preparar a gravação da sequência de dias no registro de acesso

- **Rastreio:** OBS-E03-47 (src/components/dashboard/DashboardHeader.tsx:217)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E059, E062, E064
- **Objetivo de negócio:** "Sequência: 0 dias" passa a mostrar o número real em todas as telas.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D12
- **Contexto mínimo:** profiles.streak = 0 nos 8 perfis. increment_streak não tem chamador e, por usar last_access_at, nunca somaria: registrar_meu_acesso (useAuth.tsx:39) atualiza essa coluna antes. Leitores: DashboardHeader.tsx:216, SidebarUserStats.tsx:24, Profile.tsx:197, ManagerDashboard.tsx:100 e get_weekly_goals (meta "Manter a ofensiva").
- **Escopo — fazer:**
  1. Migration: registrar_meu_acesso passa a calcular, em America/Sao_Paulo, com o last_access_at anterior: mesmo dia mantém (mínimo 1), dia seguinte da regra de D12 soma 1, senão volta a 1; best_streak = maior.
  2. Manter a janela de 5 min e os grants.
  3. Provar em Postgres descartável.
  4. Escrever o .down.sql e deixar a PR aberta para a aprovação.
- **Escopo — NÃO fazer:** Não inventar sequência retroativa; não creditar XP aqui.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>.sql`, `src/test/registrarMeuAcesso.test.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Descartável: acesso em dias seguidos dá 1 e 2; com falta, volta a 1; no mesmo dia não muda
  - [ ] PR aberta com o .down.sql e a saída do banco descartável; nada aplicado em produção
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E110
- **Evidência a anexar:** Saída das consultas · **Rollback:** Reaplicar a função anterior; zerar streak só com aval do dono · **Se travar:** registrar o erro aqui e parar (regra 11).

### E062 — Retirar o painel de tentativas de login sem registro novo

- **Rastreio:** E02-L801 (estado/02:801), OBS-E03-50 (src/hooks/useLoginLockout.ts:11), OBS-E09-01 (estado/09:423)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E059–E061, E064
- **Objetivo de negócio:** O administrador deixa de ler uma lista parada como se fosse atual.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D13
- **Contexto mínimo:** LoginAttemptsPanel.tsx:31 lê login_attempts; o último registro é de 12/12/2026, porque o aviso passou ao navegador (useLoginLockout.ts:11-14). Remover só com a opção (A) da decisão.
- **Escopo — fazer:**
  1. Remover a aba "attempts" de SecurityAdminTab.tsx:55,60 e o cartão de SecurityDashboard.tsx:20.
  2. Remover a escuta de login_attempts em useSecurityPushNotifications.ts:176.
  3. Apagar LoginAttemptsPanel e o export em security/index.ts:5.
  4. Sem resposta do dono: em vez de remover, mostrar "Sem coleta desde {data}" no painel e "—" no card de SecurityOverviewTab.tsx:155, tratando isError.
- **Escopo — NÃO fazer:** Não apagar a tabela nem as linhas antigas.
- **Arquivos/objetos esperados:** `src/components/security/SecurityAdminTab.tsx`, `src/pages/SecurityDashboard.tsx`, `src/hooks/useSecurityPushNotifications.ts`, `src/components/security/LoginAttemptsPanel.tsx`.
- **Checklist de conclusão:**
  - [ ] `rg -n "LoginAttemptsPanel" src` vazio
  - [ ] Antes de remover: `select max(created_at) from login_attempts` continua 2026-12-12
  - [ ] Em produção, /security abre sem a aba e sem erro no console
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L801, OBS-E03-50, OBS-E09-01 → resolvido (E062)
- **Evidência a anexar:** Resultado da consulta e captura de /security · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E063 — Alinhar no banco a rotina que lê tentativas de login

- **Rastreio:** OBS-E03-58 (src/hooks/useLoginLockout.ts:11)
- **Onda / ordem:** onda 2 · depois de E062 · paralelizável com E059, E060, E064
- **Objetivo de negócio:** Rotina e números de segurança passam a refletir só o que é medido.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D13
- **Contexto mínimo:** O job varredura-brute-force e get_security_stats leem a mesma tabela do painel (OBS-E03-58; reconfirmar antes de mexer). Só com a opção (A) da decisão.
- **Escopo — fazer:**
  1. Registrar comando e agenda do job em cron.job.
  2. Com aval do dono, desativar o job com cron.alter_job(active := false), por migration.
  3. Tirar de get_security_stats o número vindo de login_attempts, ou devolver nulo com a tela dizendo "não medido".
  4. Conferir no painel do Supabase o limite nativo de tentativas e registrar o valor na PR.
- **Escopo — NÃO fazer:** Não apagar função nem dados; não mexer em blocked_ips.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>.sql`, `src/pages/SecurityDashboard.tsx` ⚠ confirmar.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] `select active from cron.job where jobname='varredura-brute-force'` = false
  - [ ] A tela /security não mostra contagem de tentativas igual a 0 como dado medido
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: OBS-E03-58 → resolvido (E063)
- **Evidência a anexar:** Consulta antes e depois · **Rollback:** Reativar com cron.alter_job(active := true) e reaplicar a função anterior · **Se travar:** registrar o erro aqui e parar (regra 11).

### E064 — Dizer que o radar de competências é um índice de atividade

- **Rastreio:** E03-L521 (estado/03:521)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E060–E063
- **Objetivo de negócio:** Ninguém confunde uso do sistema com avaliação profissional.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D14
- **Contexto mínimo:** competencyService.ts calcula 6 áreas por contagem (módulos*10, kudos*15, dias pontuais*2...). CompetencyRadar.tsx:200 e TeamCompetencyDashboard.tsx mostram como competência, com lacuna abaixo de 40 (:177). Vale a opção A de D14.
- **Escopo — fazer:**
  1. Trocar o título por "Índice de atividade por área" nas duas telas.
  2. Acrescentar "Como é calculado", com a fonte de cada área em linguagem simples.
  3. Exportar de competencyService a lista de fontes, para texto e conta não divergirem.
- **Escopo — NÃO fazer:** Não mudar os pesos nem gravar nota.
- **Arquivos/objetos esperados:** `src/services/competencyService.ts`, `src/components/CompetencyRadar.tsx`, `src/components/manager/TeamCompetencyDashboard.tsx`.
- **Checklist de conclusão:**
  - [ ] `rg -n "Radar de competências" src/components` vazio
  - [ ] Teste vitest: o bloco "Como é calculado" lista as 6 áreas
  - [ ] Em produção, a tela de perfil mostra o título novo
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L521 → resolvido (E064)
- **Evidência a anexar:** Captura das duas telas · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E065 — Preparar a retirada das contas de demonstração dos rankings

- **Rastreio:** OBS-E04-03 (estado/04:267)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com nenhuma
- **Objetivo de negócio:** Equipe só vê colegas reais em ranking, leilão e torneio.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D15
- **Contexto mínimo:** 4 contas de demonstração nunca entraram e têm 1.500 a 3.200 de XP, 7 lances e 4 inscrições em torneio (consulta de 31/12). A exclusão lógica com restauração existe desde a PR #1208.
- **Escopo — fazer:**
  1. Listar por id, sem nome, toda linha dessas contas e o leilão ou torneio que depende dela.
  2. Preparar migration que inativa os 4 perfis pelo mecanismo de exclusão lógica.
  3. Encerrar ou refazer o leilão e o torneio que ficarem sem participante.
  4. Ensaiar ida e volta em Postgres descartável com scripts/db-tests/rodar.sh.
- **Escopo — NÃO fazer:** Não aplicar; não apagar em definitivo; não tocar nas contas reais nem na conta E2E; não escrever e-mail na PR.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo), `docs/estado/04-dados-e-runtime.md`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Prova em banco descartável: perfis somem das leituras e voltam após restaurar
  - [ ] db-migrate.yml mode=check verde na PR
  - [ ] A PR traz a contagem de linhas por tabela, só com ids
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E066
- **Evidência a anexar:** PR com a migration, a contagem e a saída do ensaio · **Rollback:** Fechar a PR sem aplicar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E066 — Aplicar em produção a retirada das contas de demonstração

- **Rastreio:** OBS-E04-06 (estado/04:267), OBS-E04-03 (estado/04:267)
- **Onda / ordem:** onda 2 · depois de E065 · paralelizável com nenhuma
- **Objetivo de negócio:** Equipe só vê colegas reais em ranking, leilão e torneio.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D15
- **Contexto mínimo:** Depende da migration preparada na etapa anterior e do sim do dono. Em 31/12 as 4 contas têm XP de 1.500 a 3.200, 7 lances e 4 inscrições em torneio. O apply é feito por db-migrate.yml na main (PR #1253).
- **Escopo — fazer:**
  1. Rodar db-migrate.yml mode=apply na main.
  2. Abrir ranking, leilão e torneio com a conta E2E.
  3. Comparar as contagens com as da PR de preparação.
- **Escopo — NÃO fazer:** Não apagar em definitivo; não aplicar por SQL avulso.
- **Arquivos/objetos esperados:** `docs/estado/04-dados-e-runtime.md`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Ranking em produção não lista nenhuma das 4 contas
  - [ ] SELECT mostra as 4 em registros_excluidos ou inativas
  - [ ] O XP das contas reais é igual ao de antes do apply
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: OBS-E04-03, OBS-E04-06 → resolvido (E066)
- **Evidência a anexar:** Contagem antes e depois por tabela · **Rollback:** Restaurar os registros pela tela Registros excluídos · **Se travar:** registrar o erro aqui e parar (regra 11).

### E067 — Verificar em produção a onda 2

- **Rastreio:** todos os IDs fechados na onda 2 (46, ver matriz)
- **Onda / ordem:** onda 2 · depois de todas as etapas da onda · paralelizável com nenhuma
- **Objetivo de negócio:** Mostrar só número verdadeiro, com prova.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Evidências nas etapas da onda. Comparar com docs/plano-execucao-2026-12-25/retrato-inicial.md.
- **Escopo — fazer:**
  1. Repetir em produção os itens de checklist que falam de produção nas etapas da onda.
  2. Anotar o que ficou ⛔ e por qual decisão.
- **Escopo — NÃO fazer:** Não corrigir o que reprovar: reabrir a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`.
- **Checklist de conclusão:**
  - [ ] Etapas E037 a E066: cada uma ✅ ou ⛔ com a decisão que falta
  - [ ] Uma evidência de produção por etapa que mudou comportamento
  - [ ] `select count(*) from cron.job_run_details where status='failed' and start_time>now()-interval '24 hours'` não maior que no retrato inicial
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Tabela etapa × evidência · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).
