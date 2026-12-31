# Onda 2: Mostrar só número verdadeiro (E047 a E056)

Objetivo: Painéis e avisos que hoje exibem zero, risco ou média sem dado por trás. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E047 — Dizer "sem referência de mercado" em vez de culpar a falta de respostas

- **Rastreio:** E02-L628 (estado/02:628)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E044, E045, E048, E049
- **Objetivo de negócio:** Gestor entende por que o comparativo está vazio.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** BenchmarkComparison.tsx:106-120 mostra "Ainda não há respostas suficientes" sempre que nada é comparável. Em 31/12 a RPC get_engagement_pillar_benchmark não acha referência: 0 linhas com region=BR em climate_benchmarks.
- **Escopo — fazer:**
  1. Separar dois vazios: rows sem score interno → texto atual; com score e sem benchmark_average → "Ainda não há referência de mercado cadastrada".
  2. Esconder os seletores de setor e porte no segundo caso.
  3. Tirar o benchmark de AutoInsights quando não houver referência.
- **Escopo — NÃO fazer:** Não criar número de mercado.
- **Arquivos/objetos esperados:** `src/components/engagement/diagnostics/BenchmarkComparison.tsx`, `src/pages/ClimateDiagnostics.tsx`, `src/test/benchmarkSemReferencia.test.tsx` (novo).
- **Checklist de conclusão:**
  - [ ] `bunx vitest run src/test/benchmarkSemReferencia.test.tsx` cobre os dois vazios
  - [ ] O mesmo teste prova que o seletor "Setor de referência" não existe no segundo vazio
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L628 → resolvido (E047)
- **Evidência a anexar:** Saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E048 — Tirar do painel de limites os campos que não têm efeito

- **Rastreio:** OBS-E02M-12 (estado/02:858)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E045, E047, E050, E051
- **Objetivo de negócio:** Administrador só ajusta o que muda alguma coisa.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** RateLimitRulesPanel.tsx:172-176 e :225/:246 editam e listam "Duração do bloqueio", que _shared/rate-limiter.ts lê e não aplica (docs/estado/02-componentes.md:872). As 3 regras /auth são tratadas pelo serviço de login, não por esta tabela.
- **Escopo — fazer:**
  1. Remover o campo e a coluna de duração, mantendo o valor no banco.
  2. Nas regras /auth, trocar o interruptor por "Definido no serviço de login".
  3. Explicar no topo que as regras valem para as funções de IA listadas.
- **Escopo — NÃO fazer:** Não mudar rate_limit_rules nem o rate-limiter.
- **Arquivos/objetos esperados:** `src/components/security/RateLimitRulesPanel.tsx`, `src/test/painelDeLimites.test.tsx` (novo).
- **Checklist de conclusão:**
  - [ ] `rg -n "Duração do bloqueio" src/components/security` retorna 0
  - [ ] `bunx vitest run src/test/painelDeLimites.test.tsx`: regra /auth sem interruptor, regra /functions com interruptor
  - [ ] Em produção, /security → Regras mostra "Definido no serviço de login" 3 vezes
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02M-12 → resolvido (E048)
- **Evidência a anexar:** Saída do teste e captura · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E049 — Mostrar erro, e não "nenhum dispositivo", quando a lista falha

- **Rastreio:** E03-L117 (estado/03:117), OBS-E03-49 (src/hooks/useDeviceDetection.ts:137)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E040, E043, E045, E047
- **Objetivo de negócio:** A pessoa não conclui que ninguém acessou a conta quando a leitura falhou.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** useDeviceDetection.ts:128-131 devolve [] no erro e DevicesPanel.tsx:103 mostra "Nenhum dispositivo conectado". userDevicesService.ts:9 (listByUser) já lança erro. getUnreadAlerts (:137) e markAlertAsRead (:153) não têm consumidor.
- **Escopo — fazer:**
  1. DevicesPanel passa a usar react-query com userDevicesService.listByUser.
  2. No erro, ErrorState compacto com "Tentar de novo".
  3. Remover getUserDevices, getUnreadAlerts e markAlertAsRead do hook.
- **Escopo — NÃO fazer:** Não mexer em registerDevice nem na edge detect-new-device.
- **Arquivos/objetos esperados:** `src/components/security/DevicesPanel.tsx`, `src/hooks/useDeviceDetection.ts`, `src/components/ui/error-state.tsx` (só uso).
- **Checklist de conclusão:**
  - [ ] Teste vitest: listByUser rejeitado mostra "Tentar de novo" e não "Nenhum dispositivo conectado"
  - [ ] `rg -n "getUserDevices|getUnreadAlerts|markAlertAsRead" src` vazio
  - [ ] Em produção, o painel lista o dispositivo atual
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L117, OBS-E03-49 → resolvido (E049)
- **Evidência a anexar:** Saída do teste e captura do painel · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E050 — Contar a nota 0 no NPS e buscar só o necessário no humor

- **Rastreio:** E03-L806 (estado/03:806), OBS-SV-02 (estado/03:822)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E048, E051–E053
- **Objetivo de negócio:** NPS da pesquisa rápida deixa de sair maior que o real.
- **Tipo:** código-backend · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** pulseSurveysService.ts:201 usa .filter(Boolean) e joga fora a nota 0. As duas leituras da análise (:180-190) ignoram error: falha vira "0 respostas". moodTrackerService.ts:144 faz select("*") e usa só entry_date, mood_score e factors.
- **Escopo — fazer:**
  1. Trocar o filtro por resposta não nula, não indefinida e não vazia.
  2. Relançar o erro das 2 leituras de getSurveyAnalytics; SurveyCreator.tsx:211 mostra aviso com nova tentativa.
  3. Em getTeamMoodStats, listar as 3 colunas usadas.
- **Escopo — NÃO fazer:** Não mudar a fórmula do NPS nem o escore SUS.
- **Arquivos/objetos esperados:** `src/services/pulseSurveysService.ts`, `src/services/moodTrackerService.ts`, `src/components/admin/SurveyCreator.tsx`, `src/test/pulseSurveysService.test.ts`.
- **Checklist de conclusão:**
  - [ ] Teste vitest: notas 0, 10 e 10 dão NPS 33, não 100
  - [ ] Teste vitest: erro na leitura das respostas rejeita a promessa
  - [ ] `rg -n "filter\(Boolean\)" src/services/pulseSurveysService.ts` vazio
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L806, OBS-SV-02 → resolvido (E050)
- **Evidência a anexar:** Saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E051 — Avisar quando a senha não pôde ser conferida em vazamentos

- **Rastreio:** E03-L1096 (estado/03:1096)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E048, E050, E052, E053
- **Objetivo de negócio:** Ninguém recebe selo verde de uma checagem que não aconteceu.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** authValidations.ts:145 (resposta ruim) e :165 (falha ou 4 s de espera) devolvem isLeaked false, igual a senha limpa. PasswordStrengthIndicator.tsx:246-253 mostra "Senha não encontrada em vazamentos". Auth.tsx:190 bloqueia só quando vazou.
- **Escopo — fazer:**
  1. Acrescentar verificada: boolean ao retorno de checkPasswordLeaked.
  2. No indicador, com verificada false, mostrar em tom neutro "Não foi possível conferir agora".
  3. Registrar com logger.warn, sem a senha nem o prefixo.
- **Escopo — NÃO fazer:** Não bloquear o cadastro quando o serviço externo cair.
- **Arquivos/objetos esperados:** `src/lib/authValidations.ts`, `src/components/PasswordStrengthIndicator.tsx`, `src/test/authValidations.test.ts` (novo).
- **Checklist de conclusão:**
  - [ ] Teste vitest: resposta 503 e tempo esgotado dão verificada false
  - [ ] Teste vitest: com verificada false, "Senha não encontrada em vazamentos" não aparece
  - [ ] Em produção, com api.pwnedpasswords.com bloqueado no navegador, /auth mostra o texto neutro e o cadastro segue
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L1096 → resolvido (E051)
- **Evidência a anexar:** Captura do texto neutro · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E052 — Fazer falha de leitura em 1:1, potenciais e competências aparecer

- **Rastreio:** E03-L811 (estado/03:811), OBS-SV-08 (estado/03:516)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E043, E050, E051, E053
- **Objetivo de negócio:** O gestor não decide achando que a pessoa não tem dado.
- **Tipo:** código-backend · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** oneOnOnePreparationService.ts:110-194 desestrutura só data em 9 consultas. highPotentialService.ts:218-220 usa r.data de 15 consultas e :492-505 ignora erro. competencyService.ts:126 e :204 usam Promise.all sem checar. successionService.ts:53-76 idem em 4. Essas telas não estão na lista de E056 e E057.
- **Escopo — fazer:**
  1. Criar em src/lib um auxiliar exigirDados(resposta) que lança o erro do PostgREST.
  2. Usar nas consultas dos 4 serviços.
  3. Conferir ErrorState com nova tentativa em Checkins.tsx, HighPotentialsPanel e SuccessionPanel.
- **Escopo — NÃO fazer:** Não transformar "zero linhas" em erro; não mudar cálculo.
- **Arquivos/objetos esperados:** `src/lib/exigirDados.ts` (novo), `src/services/oneOnOnePreparationService.ts`, `src/services/highPotentialService.ts`, `src/services/competencyService.ts`, `src/services/successionService.ts`.
- **Checklist de conclusão:**
  - [ ] Teste vitest por serviço: erro em 1 consulta rejeita a promessa
  - [ ] Teste vitest: 0 linhas continua devolvendo contexto vazio
  - [ ] Em produção, /checkins com a tabela goals bloqueada no navegador mostra "Tentar novamente"
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L811, OBS-SV-08 → resolvido (E052)
- **Evidência a anexar:** Saída dos testes e captura do erro · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E053 — Mostrar falha e buscar nomes em lote em push, marca e troca de senha

- **Rastreio:** E03-L813, E03-L814, E03-L824, E03-L825
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E043, E050–E052
- **Objetivo de negócio:** Falha de rede não vira "nenhum aparelho" nem "nenhum pedido".
- **Tipo:** código-backend · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Devolvem vazio no erro: pushHistoryService.ts:46,64; pushSubscriptionService.ts:230,296; organizationService.ts:58,68,75. passwordResetService.ts:132-153 faz até 2 consultas por pedido e tem 4 métodos sem chamador (:31,46,186,205).
- **Escopo — fazer:**
  1. Registrar e relançar nesses 7 pontos; null só para "não existe".
  2. usePushHistory e PushDeviceList: expor isError e usar ErrorState.
  3. useOrganization: manter a marca padrão no erro.
  4. getAllRequests: buscar perfis com um .in() para pedido e revisor; apagar os 4 métodos.
- **Escopo — NÃO fazer:** Não mudar as funções de aprovar e recusar troca de senha.
- **Arquivos/objetos esperados:** `src/services/pushHistoryService.ts`, `src/services/pushSubscriptionService.ts`, `src/services/organizationService.ts`, `src/services/passwordResetService.ts`, `src/hooks/usePushHistory.ts`, `src/components/PushNotificationHistory.tsx`.
- **Checklist de conclusão:**
  - [ ] Teste vitest: erro em listMine e listDevices rejeita
  - [ ] Teste vitest: 10 pedidos geram 1 consulta a profiles
  - [ ] `rg -n "hasPendingRequest|getPendingCount|getMyRequests" src/services` vazio
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L813, E03-L814, E03-L824, E03-L825 → resolvido (E053)
- **Evidência a anexar:** Saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E054 — Usar só dado com fonte na sucessão e na nota de potencial

- **Rastreio:** E03-L536 (estado/03:536), E03-L838 (estado/03:838)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E055–E058
- **Objetivo de negócio:** O plano de sucessão para de citar risco que ninguém mediu; a nota de colaboração usa só o que o sistema mede.
- **Tipo:** código-backend · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** successionService.ts:91-93 conta tempo de casa desde profiles.created_at (cadastro no app) e :138 vira risco de saída alto acima de 5 anos; :331-334 escreve "Titular com alto risco de saída". user_positions.started_at existe; hire_date está vazia nos 8 perfis. highPotentialService.ts:55 e :59 declaram teamChallengesParticipated e levelUpsLast90Days; :323 e :328 fixam 0; :378 soma o primeiro na colaboração. Não há tabela de desafio de equipe nem histórico de nível.
- **Escopo — fazer:**
  1. Calcular tempoNoCargo por user_positions.started_at do vínculo principal.
  2. Remover retirementRisk do tipo e o fator de :331-334.
  3. Trocar a consulta de cargo por candidato (:180-186) por um .in().
  4. Remover os 2 campos do tipo, do padrão (:169-171) e do lote.
  5. Na colaboração, manter mentoria*15 e kudos dados*5, limite 100.
  6. Ajustar os testes.
- **Escopo — NÃO fazer:** Não estimar risco por outra regra; não criar tabela nova; não mudar os outros pesos.
- **Arquivos/objetos esperados:** `src/services/successionService.ts`, `src/test/successionService.test.ts`, `src/services/highPotentialService.ts`, `src/test/highPotentialService.test.ts`.
- **Checklist de conclusão:**
  - [ ] `rg -n "retirementRisk|alto risco de sa" src` vazio
  - [ ] Teste vitest: 20 candidatos geram 1 consulta a user_positions
  - [ ] `rg -n "teamChallengesParticipated|levelUpsLast90Days" src` vazio
  - [ ] Teste vitest: 2 mentorias e 4 kudos dados dão colaboração 50
  - [ ] `npm run typecheck`, `npm run lint` e `npm test` com código 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L536, E03-L838 → resolvido (E054)
- **Evidência a anexar:** Saída dos comandos · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E055 — Tirar o texto técnico que ainda escapa nas mensagens de erro

- **Rastreio:** OBS-F190-87 (planos/PLANO-190-ETAPAS-FRONTEND.md:3653)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E054, E056–E058
- **Objetivo de negócio:** Gestor entende o que falhou e o que fazer.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A #1183 levou os avisos a getErrorMessage. Restam textos crus em NotificationTemplatesAdmin.tsx:98, IncidentMetrics.tsx:247, Pdi.tsx:540, useAICoach.ts:275 e Shop.tsx:566. errorMessages.ts:80-83 ainda devolve o original com menos de 100 caracteres sem acento, então inglês curto do banco passa.
- **Escopo — fazer:**
  1. Em errorMessages.ts, tratar por code (23505, 23503, 23514, 42501, PGRST116) antes do texto e só repassar texto sem acento quando code for P0001 ou 22023, ou quando não houver code (erro nosso).
  2. Usar getErrorMessage nos 5 pontos.
  3. Teste do mapeamento.
- **Escopo — NÃO fazer:** Não esconder as mensagens de regra em português que vêm das RPCs.
- **Arquivos/objetos esperados:** `src/lib/errorMessages.ts`, `src/components/admin/NotificationTemplatesAdmin.tsx`, `src/pages/IncidentMetrics.tsx`, `src/pages/Pdi.tsx`, `src/hooks/useAICoach.ts`, `src/pages/Shop.tsx`.
- **Checklist de conclusão:**
  - [ ] Teste: erro com code 23505 e texto em inglês devolve "Este registro já existe."
  - [ ] Teste: erro com code XX000 e texto "deadlock detected" devolve "Ocorreu um erro. Tente novamente."
  - [ ] rg "\b(e|error)\.message" nos 5 arquivos retorna 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-F190-87 → resolvido (E055)
- **Evidência a anexar:** Saída do teste e do rg · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E056 — Fazer falha de leitura em campanhas, quiz e desafios aparecer como erro

- **Rastreio:** F190-A9 (planos/PLANO-190-ETAPAS-FRONTEND.md:7275)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E054, E055, E057, E058
- **Objetivo de negócio:** Falha deixa de parecer lista vazia.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** No erro, salesCampaignsService.ts:167, campaignTeamsService.ts:124-306, campaignImportService.ts:197,266, quizService.ts:70,132, quizStatsService.ts:45-123, comboService.ts:38-115 e autoChallengesService.ts:195 devolvem [] ou null.
- **Escopo — fazer:**
  1. Nesses 7 arquivos, registrar com logger e relançar; devolver null só para PGRST116/zero linhas.
  2. Nas telas (SalesCampaigns, CampaignTeamsDashboard, CampaignHistory, QuizCategoryStats, HardestQuestionsRanking, ComboHistory), usar ErrorState com "Tentar novamente".
  3. Ajustar os testes.
- **Escopo — NÃO fazer:** Não mudar assinatura nem formato do retorno de sucesso; não repetir telas já cobertas por E122-E124.
- **Arquivos/objetos esperados:** `src/services/salesCampaignsService.ts`, `src/services/campaignTeamsService.ts`, `src/services/campaignImportService.ts`, `src/services/quizStatsService.ts`, `src/services/quizService.ts`, `src/services/comboService.ts`, `src/services/autoChallengesService.ts`.
- **Checklist de conclusão:**
  - [ ] Teste: supabase com erro faz salesCampaignsService.list rejeitar
  - [ ] Teste: /campanhas com erro mostra "Tentar novamente" e não "nenhuma campanha"
  - [ ] rg -c "return \[\];" src/services/quizStatsService.ts retorna 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A9 → resolvido (E056)
- **Evidência a anexar:** Saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).
