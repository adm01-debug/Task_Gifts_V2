# Onda 2: Mostrar só número verdadeiro (E037 a E046)

Objetivo: Painéis e avisos que hoje exibem zero, risco ou média sem dado por trás. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

Linha cheia = depende de; linha tracejada = espera a decisão do dono.

```mermaid
graph LR
  E041 --> E042
  E062 --> E063
  E065 --> E066
  D11{{D11}} -.-> E060
  D12{{D12}} -.-> E061
  D13{{D13}} -.-> E062 & E063
  D14{{D14}} -.-> E064
  D15{{D15}} -.-> E065 & E066
  resto[todas as etapas da onda] --> E067
```

### E037 — Fazer a análise de humor usar os dados da equipe

- **Rastreio:** OBS-E02-02 (estado/02:401)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E038, E041, E042, E044
- **Objetivo de negócio:** RH passa a ver o clima da equipe, não o do próprio admin.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** MoodAnalytics.tsx:31-59 calcula média, tendência, distribuição e registros com moodHistory, que é getMyMoodHistory. teamStats (moodTrackerService.ts:129-191) já traz média, total e distribuição por dia.
- **Escopo — fazer:**
  1. Média: ponderar average_mood por total_entries.
  2. Distribuição: somar distribution dos dias.
  3. Tendência: média da metade recente menos a antiga; "—" com menos de 2 dias.
  4. Registros: soma de total_entries.
  5. Trocar "Registros recentes" por resumo diário sem registro individual.
- **Escopo — NÃO fazer:** Não exibir nota, nome nem linha individual.
- **Arquivos/objetos esperados:** `src/components/admin/MoodAnalytics.tsx`, `src/test/moodAnalyticsPeriodo.test.tsx`.
- **Checklist de conclusão:**
  - [ ] rg "moodHistory" src/components/admin/MoodAnalytics.tsx = 0
  - [ ] Teste: histórico pessoal com nota 1 e equipe com nota 5 resulta em média 5,0
  - [ ] Teste: equipe vazia mostra "—", não 0,0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02-02 → resolvido (E037)
- **Evidência a anexar:** PR e saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E038 — Mostrar "Sem registros" no lugar de 0% no BI e no executivo

- **Rastreio:** OBS-E02-03 (estado/02:419)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E037, E039, E041, E042
- **Objetivo de negócio:** Direção não confunde falta de ponto ou matrícula com desempenho ruim.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** As RPCs devolvem totalCheckins e totalEnrollments; as telas usam || 0 (BIDashboard.tsx:77-79 e :166-168; ExecutiveDashboard.tsx:52-67). Hoje attendance_records=0. ExecutiveMetricCard já trata null.
- **Escopo — fazer:**
  1. Criar indicadoresComBase(metrics): devolve null para pontualidade/DAU/WAU se totalCheckins=0 e para treinamento se totalEnrollments=0.
  2. Usar no BI e no executivo.
  3. KPICard e OKR: null vira "Sem registros" e fica fora de atingidos, risco e média geral.
  4. Testes com base zero e com 0% real.
- **Escopo — NÃO fazer:** Não alterar RPC nesta etapa.
- **Arquivos/objetos esperados:** `src/lib/indicadoresComBase.ts` (novo), `src/pages/BIDashboard.tsx`, `src/pages/ExecutiveDashboard.tsx`, `src/components/bi/BIOKRsTab.tsx`, `src/components/bi/BITrainingTab.tsx`.
- **Checklist de conclusão:**
  - [ ] Teste: totalCheckins=0 mostra "Sem registros" e "Em risco" não conta
  - [ ] Teste: 10 check-ins e 0 pontuais mostra 0%
  - [ ] Em produção, /bi mostra "Sem registros" em Pontualidade enquanto a tabela estiver vazia
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02-03 → resolvido (E038)
- **Evidência a anexar:** PR, testes e consulta select count(*) from attendance_records · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E039 — Tirar a seta inventada do ranking e fazer a lista se atualizar

- **Rastreio:** E02-L153 (estado/02:153)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E038, E041, E042, E046
- **Objetivo de negócio:** Ranking da home só diz o que é verdade.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** LiveLeaderboard.tsx:35-50 deriva seta de streak e quests; :184 diz "Ao vivo", mas useLeaderboard (useProfiles.ts:62) não tem canal nem intervalo; o botão final (:303) abre /estatisticas, que é a tela pessoal.
- **Escopo — fazer:**
  1. Remover trend, calculateTrend e getTrendIcon.
  2. Adicionar refetchInterval de 60 s em useLeaderboard, sem segundo plano.
  3. Rótulo do botão: "Ver minhas estatísticas".
  4. Teste do intervalo e da ausência da seta.
- **Escopo — NÃO fazer:** As demais traduções do cartão são do PLANO-150 E135.
- **Arquivos/objetos esperados:** `src/components/LiveLeaderboard.tsx`, `src/hooks/useProfiles.ts`, `src/test/` (novo teste).
- **Checklist de conclusão:**
  - [ ] rg "calculateTrend|getTrendIcon" src = 0
  - [ ] rg -A8 "function useLeaderboard" src/hooks/useProfiles.ts mostra refetchInterval
  - [ ] Em produção, a home repete a consulta do ranking após 60 s (aba Rede)
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L153 → resolvido (E039)
- **Evidência a anexar:** PR, teste e captura da aba Rede · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E040 — Corrigir rótulos do BI e do executivo que prometem outra medida

- **Rastreio:** OBS-E01-02, OBS-E02-05, OBS-E02-06, OBS-E02-07
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E041, E042, E046, E049
- **Objetivo de negócio:** Quem lê o BI entende o que cada número mede.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** BIOverviewTab.tsx:108 e :123 dizem "XP (milhares)" para XP cheio (BIDashboard.tsx:68); BIDashboard.tsx:36 oferece 12 meses e a RPC devolve 6; :77 chama de "Adoção" o DAU, que conta check-ins do dia. ExecutiveDashboard.tsx:175 diz "Média anual por pessoa" para a soma de todo o histórico / quem fez treinamento.
- **Escopo — fazer:**
  1. Rótulo do gráfico: "XP".
  2. Remover a opção "12m" e o tipo dela.
  3. Renomear o OKR para "Presença hoje (ponto)".
  4. No executivo: "Média por pessoa que fez treinamento, desde o início"; atualizar os testes.
- **Escopo — NÃO fazer:** Não mudar cálculo.
- **Arquivos/objetos esperados:** `src/pages/BIDashboard.tsx`, `src/components/bi/BIOverviewTab.tsx`, `src/pages/ExecutiveDashboard.tsx`, `src/test/` (testes do BI).
- **Checklist de conclusão:**
  - [ ] rg "XP \(milhares\)|\"12m\"" src/pages src/components/bi = 0
  - [ ] Teste: seletor lista exatamente 3 e 6 meses
  - [ ] Bundle publicado sem "XP (milhares)"
  - [ ] rg "Média anual por pessoa" src/pages/ExecutiveDashboard.tsx = 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E01-02, OBS-E02-05, OBS-E02-06, OBS-E02-07 → resolvido (E040)
- **Evidência a anexar:** PR e saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E041 — Preparar o XP mensal real e o acesso do gestor às estatísticas do quiz

- **Rastreio:** OBS-E01-01 (estado/01:50)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E037–E040
- **Objetivo de negócio:** Deixar pronta e testada a conta certa de XP por mês e o acesso do gestor ao quiz.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Lido no banco em 31/12: get_monthly_trends grava em totalXp o SUM(profiles.xp) atual de quem existia no mês e corta datas em UTC, como get_executive_metrics; get_quiz_category_stats exige _require_admin e /quiz/admin é rota de gestor (App.tsx:314). Adoção, horas e score já corrigidos (#1258, #1259).
- **Escopo — fazer:**
  1. totalXp do mês = soma de economy_grants com credit=xp e revoked_at nulo criados no mês.
  2. Trocar CURRENT_DATE e DATE() por America/Sao_Paulo nas duas funções de métrica.
  3. Quiz: trocar _require_admin() por _require_manager_or_admin(), que já existe.
  4. Estender scripts/db-tests/relatorio-executivo.sql com os casos novos.
- **Escopo — NÃO fazer:** Não mexer em adoção, horas nem score, já corrigidos em #1258 e #1259.
- **Arquivos/objetos esperados:** `supabase/migrations/` (nova), `scripts/db-tests/relatorio-executivo.sql`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Teste SQL: mês sem lançamento devolve totalXp=0, mesmo com profiles.xp maior que 0
  - [ ] Teste SQL: check-in às 22h de Brasília conta no dia certo
  - [ ] Teste SQL: gestor executa a do quiz e é recusado em get_monthly_trends
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E042
- **Evidência a anexar:** PR com o SQL e a saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E042 — Aplicar em produção o XP mensal real e o acesso ao quiz

- **Rastreio:** OBS-E01-04 (estado/01:201), OBS-E01-01 (estado/01:50)
- **Onda / ordem:** onda 2 · depois de E041 · paralelizável com E037–E040
- **Objetivo de negócio:** Direção vê o XP ganho em cada mês; gestor vê o desempenho do quiz.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Depende do arquivo da E041 mergeado. Aplicação pelo workflow db-migrate.yml (check, depois apply; só a partir da main). economy_grants tinha 8 lançamentos de XP em 31/12.
- **Escopo — fazer:**
  1. Rodar db-migrate em check e conferir que só esta versão falta.
  2. Rodar apply.
  3. Comparar os campos com as contagens de base.
- **Escopo — NÃO fazer:** Não editar função direto no banco fora da migration.
- **Arquivos/objetos esperados:** `.github/workflows/db-migrate.yml` (só execução).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] prosrc de get_monthly_trends não contém 'SUM(xp)' e contém 'economy_grants'
  - [ ] prosrc de get_quiz_category_stats não contém '_require_admin()'
  - [ ] A versão consta em supabase_migrations.schema_migrations
  - [ ] Run do db-migrate com success e versão no ledger
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E01-01, OBS-E01-04 → resolvido (E042)
- **Evidência a anexar:** Saída das 4 consultas e link da execução · **Rollback:** Nova migration recriando as definições anteriores (guardadas na PR da E041) · **Se travar:** registrar o erro aqui e parar (regra 11).

### E043 — Remover dois enfeites que fingem informação na home

- **Rastreio:** OBS-E02-12 (estado/02:185), OBS-E02-13 (estado/02:222)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E046, E049, E052, E053
- **Objetivo de negócio:** Faixa de evento e duelo semanal só mostram dado real.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** SeasonalEventBanner.tsx:89-92 mostra sempre "Drops lendarios detectados"; WeeklyChallengeCard.tsx:313-314 acende 3 de 5 traços fixos.
- **Escopo — fazer:**
  1. Remover o bloco "Drops lendarios"; o selo {event.xp_multiplier}x XP (:77) já dá o dado real, e passa a sumir com multiplicador 1 ou nulo.
  2. Remover os 5 traços do duelo.
  3. Teste da faixa com multiplicador 2 e 1.
- **Escopo — NÃO fazer:** Textos restantes do cartão são do PLANO-150 E135.
- **Arquivos/objetos esperados:** `src/components/SeasonalEventBanner.tsx`, `src/components/WeeklyChallengeCard.tsx`, `src/test/` (novo teste).
- **Checklist de conclusão:**
  - [ ] rg "Drops lendarios|i <= 3" src/components/SeasonalEventBanner.tsx src/components/WeeklyChallengeCard.tsx = 0
  - [ ] Teste: multiplicador 2 mostra "2x XP"; 1 não mostra nada
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02-12, OBS-E02-13 → resolvido (E043)
- **Evidência a anexar:** PR e saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E044 — Parar de marcar como "Alto risco" quem não tem dado em Altos Potenciais

- **Rastreio:** E02-L648 (estado/02:648)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E037, E045–E047
- **Objetivo de negócio:** Gestor deixa de ver risco de saída inventado.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** src/services/highPotentialService.ts: sem mood_entries, avgMood=3 → engajamento 12 → determineRiskOfLeaving "high"; sem metas goalsRate=50; growth parte de 50. Em 31/12 os 8 perfis têm 0 kudos, humor e 1:1: todos saem "Alto risco".
- **Escopo — fazer:**
  1. Tornar anuláveis as métricas sem linha na fonte e devolver riskOfLeaving "sem_dados" quando engajamento não tiver nenhum sinal.
  2. Calcular a nota só com fatores que têm dado e expor quantos dos 6 foram usados.
  3. No painel, mostrar "Sem dados suficientes" no lugar do selo de risco e tirar essas pessoas da contagem "Risco de saída".
- **Escopo — NÃO fazer:** Não mudar pesos nem limiares de quem tem dado.
- **Arquivos/objetos esperados:** `src/services/highPotentialService.ts`, `src/components/manager/HighPotentialsPanel.tsx`, `src/test/highPotentialService.test.ts`.
- **Checklist de conclusão:**
  - [ ] `bunx vitest run src/test/highPotentialService.test.ts` passa com caso novo: pessoa sem linhas → "sem_dados" e nota nula
  - [ ] Em produção, /manager com o usuário E2E → "Identificar HiPos": contador "Risco de saída" = 0 enquanto kudos, mood_entries e checkins tiverem 0 linhas
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L648 → resolvido (E044)
- **Evidência a anexar:** Saída do teste e captura do painel · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E045 — Tirar do 1:1 e do copiloto as pautas que nascem de falta de registro

- **Rastreio:** E02-L650 (estado/02:650), E02-L665 (estado/02:665)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E044, E047–E049
- **Objetivo de negócio:** Gestor recebe pauta baseada em fato; sugestão no painel do gestor passa a ter fundamento.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** src/services/oneOnOnePreparationService.ts:500 soma 20 quando nunca houve contato e :523 soma 10 sem reconhecimento: 30/100 com zero dado, e :406 abre a pauta a partir de 30. checkins, mood_entries e kudos = 0 em 31/12. src/components/manager/AICopilotDashboard.tsx:136 conta "inativos" por profiles.updated_at; :144 sugere "Melhore a taxa de conclusão de PDIs, atual 0%" com development_plans=0. ManagerDashboard.tsx:92 já usa last_access_at.
- **Escopo — fazer:**
  1. Em computeChurnRisk, contar ausência de contato ou de reconhecimento só quando a pessoa já teve algum registro anterior.
  2. Devolver null quando nenhuma fonte tiver dado e, no painel (OneOnOnePreparationPanel.tsx:117), mostrar "Ainda sem dados para estimar".
  3. Usar last_access_at; sem valor, contar em "nunca acessou" e não em "sem interação há 14 dias".
  4. Com zero planos, trocar a sugestão por "Crie o primeiro PDI".
  5. Extrair o cálculo para src/lib/sugestoesDoCopiloto.ts com teste.
- **Escopo — NÃO fazer:** Não alterar o cálculo de humor, metas e PDI; não mexer na dispensa de 24 h nem no layout.
- **Arquivos/objetos esperados:** `src/services/oneOnOnePreparationService.ts`, `src/components/checkins/OneOnOnePreparationPanel.tsx`, `src/test/oneOnOnePreparationService.test.ts`, `src/components/manager/AICopilotDashboard.tsx`, `src/lib/sugestoesDoCopiloto.ts` (novo), `src/test/sugestoesDoCopiloto.test.ts` (novo).
- **Checklist de conclusão:**
  - [ ] `bunx vitest run src/test/oneOnOnePreparationService.test.ts` passa com caso "sem registros" → sem pauta de risco
  - [ ] Em produção, /checkins → preparar 1:1 de pessoa sem registros: a página não contém o texto "Risco de Desengajamento"
  - [ ] `bunx vitest run src/test/sugestoesDoCopiloto.test.ts` cobre 0 planos, 0 acesso e acesso há 20 dias
  - [ ] Em produção, /manager não contém "Taxa atual: 0%" enquanto development_plans tiver 0 linhas
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L650, E02-L665 → resolvido (E045)
- **Evidência a anexar:** Saída do teste e captura · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E046 — Corrigir as métricas que a predição de saída envia para a IA

- **Rastreio:** OBS-E02M-10 (estado/02:650), E05-L53 (estado/05:53)
- **Onda / ordem:** onda 2 · depois de E001–E005 · paralelizável com E039, E040, E043, E044
- **Objetivo de negócio:** Alerta urgente sobre uma pessoa só aparece com fato.
- **Tipo:** edge · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** supabase/functions/churn-prediction/index.ts: `attendance?.length || 1` vira 0% de pontualidade sem ponto; XP recente lê audit_logs (4 linhas) e não economy_grants; inatividade usa updated_at. O pedido inclui campos pessoais que o cálculo não usa.
- **Escopo — fazer:**
  1. Enviar null com a instrução "sem dado não é risco" para pontualidade, XP e acesso ausentes.
  2. Ler XP de economy_grants (credit=xp, sem revoked_at) e acesso de last_access_at.
  3. Enviar só id e métricas; recolocar o nome no servidor pela resposta.
  4. Quem não tiver nenhuma fonte com dado não vai para a IA e sai em summary.semDados.
- **Escopo — NÃO fazer:** Não mudar o formato consumido por churnPredictionService.ts nem o limite de taxa.
- **Arquivos/objetos esperados:** `supabase/functions/churn-prediction/index.ts`, `supabase/functions/churn-prediction/metricas.ts` (novo), `supabase/functions/churn-prediction/metricas_test.ts` (novo).
- **Checklist de conclusão:**
  - [ ] `deno test supabase/functions/churn-prediction/` passa com caso sem ponto → null
  - [ ] Teste afirma que o corpo enviado à IA só tem userId e métricas
  - [ ] Chamada em produção com sessão E2E de admin → 200 e nenhuma pessoa sem dado em predictions
  - [ ] `rg "xp_gained" supabase/functions/churn-prediction` devolve 0
  - [ ] CI verde, PR mergeada e função publicada (run de deploy-edge-functions)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02M-10, E05-L53 → resolvido (E046)
- **Evidência a anexar:** Saída dos testes e JSON da chamada sem nomes · **Rollback:** Reverter a PR e publicar a versão anterior da função · **Se travar:** registrar o erro aqui e parar (regra 11).
