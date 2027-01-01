# Onda 1: Parar de prometer o que o sistema não cumpre (E016 a E025)

Objetivo: Erro ou promessa falsa que o colaborador vê, regra de leitura das pesquisas e a porta do Promo 360, que estreia em 05/01/2027. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E016 — Listar rascunhos do autor na página de Trilhas

- **Rastreio:** OBS-E03-44 (src/components/trails/TrailFormDialog.tsx:99)
- **Onda / ordem:** onda 1 · depois de E015 · paralelizável com E013, E017–E019
- **Objetivo de negócio:** Quem começou uma trilha consegue voltar a ela.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** LearningTrails.tsx:44 usa só usePublishedTrails (trailsService.getPublishedTrails filtra published). Rascunho só abre por endereço direto. RLS de SELECT já devolve os do próprio autor e todos ao admin.
- **Escopo — fazer:**
  1. Criar trailsService.getDraftTrails() (status draft e archived, ordenado por updated_at).
  2. Criar useDraftTrails com enabled para admin ou gestor.
  3. Mostrar a aba "Rascunhos" só para admin/gestor, com estado de erro e de vazio, e link para /trails/<id>.
- **Escopo — NÃO fazer:** Não mostrar a aba ao colaborador; não misturar rascunho na lista pública.
- **Arquivos/objetos esperados:** `src/services/trailsService.ts`, `src/hooks/useTrails.ts`, `src/pages/LearningTrails.tsx`.
- **Checklist de conclusão:**
  - [ ] Teste vitest: papel employee não vê "Rascunhos"; manager vê
  - [ ] Teste do serviço: a consulta filtra draft e archived
  - [ ] Em produção, gestor cria trilha, recarrega /trails e a encontra em Rascunhos
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E03-44 → resolvido (E016)
- **Evidência a anexar:** Captura da aba com a trilha de teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E017 — Mostrar a celebração quando a pessoa sobe de nível

- **Rastreio:** OBS-E02-01, E03-L399, OBS-E03-10, OBS-E03-11, OBS-E03-48
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E015, E016, E018, E019
- **Objetivo de negócio:** Subir de nível volta a ter festa, com o nome do nível novo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O modal ui/level-up-celebration.tsx já está montado em GamificationContext.tsx:121 (Providers.tsx:120), mas celebrateLevelUp (:61) não tem chamador; triggerLevelUp só é chamado pelo órfão useProfiles.ts:110. O XP é creditado no servidor.
- **Escopo — fazer:**
  1. Criar VigiaDeNivel dentro de Providers, abaixo do AuthProvider: lê useCurrentProfile().level e o último nível visto em localStorage por usuário.
  2. Se subiu, chamar useGamification().celebrateLevelUp(anterior, novo); no primeiro acesso só gravar.
  3. Tocar playLevelUpSound e testar também a troca de conta.
  4. Remover useGamificationSafe e as funções do contexto sem chamador.
- **Escopo — NÃO fazer:** Não creditar XP nem moedas; não abrir em /auth.
- **Arquivos/objetos esperados:** `src/components/effects/VigiaDeNivel.tsx` (novo), `src/contexts/GamificationContext.tsx`, `src/components/Providers.tsx`.
- **Checklist de conclusão:**
  - [ ] Teste vitest: nível 2→3 abre o modal 1 vez; recarregar não reabre; primeira visita não abre
  - [ ] `rg -n "useGamificationSafe" src` vazio
  - [ ] Em produção, conta de teste que muda de nível vê o modal ao voltar à aba
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02-01, E03-L399, OBS-E03-10, OBS-E03-11, OBS-E03-48 → resolvido (E017)
- **Evidência a anexar:** Captura do modal e saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E018 — Pedir as conquistas de combo quando o combo sobe

- **Rastreio:** E03-L79 (estado/03:79), OBS-E03-12 (estado/03:221-296), OBS-E03-13 (estado/03:221-296)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E016, E017, E019, E020
- **Objetivo de negócio:** As 3 conquistas de combo do catálogo passam a ser possíveis.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** combo_primeira_chama, combo_fogo_azul e combo_inferno existem e achievement_condition_met já confere user_combos no servidor. checkComboAchievements (achievementsService.ts:96) só é chamado pelo órfão useAchievements.ts:54. Maior combo até hoje: 1x.
- **Escopo — fazer:**
  1. Em ComboIndicator (variant full), quando o multiplicador do dia for 2 ou mais, chamar useCheckComboAchievements uma vez por faixa.
  2. Guardar a faixa já pedida em ref.
  3. Remover useUnlockAchievement (:24), sem uso.
- **Escopo — NÃO fazer:** Não gravar em user_combos nem em user_achievements pelo cliente.
- **Arquivos/objetos esperados:** `src/components/ComboIndicator.tsx`, `src/hooks/useAchievements.ts`.
- **Checklist de conclusão:**
  - [ ] Teste vitest: 1x não chama; 2x chama 1 vez; novo render não repete
  - [ ] `rg -n "useUnlockAchievement" src` vazio
  - [ ] Em produção, conta de teste com combo 2x: `select count(*) from user_achievements ua join achievements a on a.id=ua.achievement_id where a.key='combo_primeira_chama'` ≥ 1
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L79, OBS-E03-12, OBS-E03-13 → resolvido (E018)
- **Evidência a anexar:** Saída do teste e da consulta · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E019 — Preparar a confidencialidade das respostas da pesquisa rápida e do eNPS

- **Rastreio:** E03-L822 (estado/03:822)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E016–E018, E024
- **Objetivo de negócio:** A leitura das respostas segue o que cada pesquisa informa na tela.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Itens E03-L822 e OBS-SV-03 (detalhe no item da fonte; reconfirmar antes de mexer). Leitores: pulseSurveysService.ts:187 (análise), enpsService.ts:85-90, :163 e :202 (lista e placar). 2 pesquisas rápidas, 10 respostas; eNPS com 0.
- **Escopo — fazer:**
  1. Migration: leitura da gestão por função que devolve o previsto para cada tipo de pesquisa.
  2. Ajustar as policies de leitura da gestão conforme o item.
  3. Trocar getSurveyAnalytics, getSurveys, getResponses e getSurveyStats para as funções novas.
  4. Provar por papel em scripts/db-tests; PR aberta para o dono.
- **Escopo — NÃO fazer:** Não apagar respostas. Não aplicar em produção aqui.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>.sql`, `scripts/db-tests/respostas-sem-autoria.sql` (novo), `src/services/pulseSurveysService.ts`, `src/services/enpsService.ts`, `src/components/admin/enps/ENPSSubComponents.tsx`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Postgres descartável, por papel: o retorno de cada tipo de pesquisa segue o item da fonte
  - [ ] Postgres descartável: a própria pessoa ainda lê a própria resposta
  - [ ] Teste vitest: getSurveyAnalytics dá os mesmos números com o retorno novo
  - [ ] CI verde na PR; merge só na mesma janela de E020, porque a tela publicada depende do banco
  - [ ] Inventário: item segue aberto até E020
- **Evidência a anexar:** Saída do script por papel, sem dado real · **Rollback:** Fechar a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E020 — Aplicar a confidencialidade das respostas e conferir com cada papel

- **Rastreio:** OBS-SV-03 (estado/03:531), E03-L822 (estado/03:822)
- **Onda / ordem:** onda 1 · depois de E019 · paralelizável com E018, E024–E026
- **Objetivo de negócio:** Regra de leitura conferida antes da próxima pesquisa.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Depende da migration de E019 mergeada; ela só entra por .github/workflows/db-migrate.yml (check e depois apply).
- **Escopo — fazer:**
  1. Guardar as policies atuais das duas tabelas de resposta.
  2. Rodar db-migrate mode=check e apply logo após o deploy do front.
  3. Repetir a leitura com conta de gestor e de colaborador de teste.
- **Escopo — NÃO fazer:** Não criar pesquisa para o time real.
- **Arquivos/objetos esperados:** `.github/workflows/db-migrate.yml` (só execução).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Run do db-migrate com conclusão success
  - [ ] Conta de gestor e conta de colaborador de teste: o resultado de cada uma é o previsto no item da fonte
  - [ ] Em produção, a análise da pesquisa rápida mostra o mesmo total de respostas de antes
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: E03-L822, OBS-SV-03 → resolvido (E020)
- **Evidência a anexar:** Link do run e contagens antes e depois · **Rollback:** Reaplicar as policies guardadas e reverter a PR do front · **Se travar:** registrar o erro aqui e parar (regra 11).

### E021 — Preparar no banco o aviso e a conquista de quem recebe kudos

- **Rastreio:** F190-A20 (planos/PLANO-190-ETAPAS-FRONTEND.md:7286)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E028, E031, E033
- **Objetivo de negócio:** O colega reconhecido passa a receber o aviso.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** kudosService.ts:254-285 cria aviso e conquista pelo navegador de quem envia; a política de notifications só aceita o próprio usuário ou admin, então o aviso é recusado. unlock_achievement_secure age sobre quem chama (auth.uid()), a de quem recebe nunca sai. XP e missão já são do banco (#1210).
- **Escopo — fazer:**
  1. Escrever migration com função SECURITY DEFINER e gatilho AFTER INSERT em kudos: inserir a notificação do destinatário (respeitando user_wants_in_app_notification) e avaliar kudos_*_given de quem envia e kudos_*_received de quem recebe por achievement_condition_met.
  2. Isolar cada efeito em bloco EXCEPTION para nunca desfazer o kudos.
  3. Escrever teste de contrato da migration.
- **Escopo — NÃO fazer:** Não afrouxar a política de notifications; não aplicar em produção; não redefinir give_kudos nem os gatilhos trg_kudos_apagado, trg_desafio_kudos e trg_war_hook_kudos.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo), `src/test/` (teste novo da migration).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] bunx vitest run do teste novo termina verde
  - [ ] db-migrate.yml mode=check verde na PR
  - [ ] rg "TO authenticated" na migration não lista a função do gatilho
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E023
- **Evidência a anexar:** PR com a migration e a saída do teste · **Rollback:** Fechar a PR sem aplicar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E022 — Preparar no banco o aviso de missão atribuída e de desafio semanal

- **Rastreio:** OBS-BK-02 (src/services/questsService.ts:195)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E028, E031, E033
- **Objetivo de negócio:** Colaborador fica sabendo da missão e do desafio que recebeu.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** questsService.ts:205 avisa o colaborador com a sessão do gestor, e useWeeklyChallenge.ts:73-82 avisa o oponente com a sessão do desafiante; a política de notifications recusa os dois. Em 31/12 quest_assignments e weekly_challenges não têm gatilho de aviso (pg_trigger). Aviso gravado em notifications já segue para o push (#1236).
- **Escopo — fazer:**
  1. Gatilho AFTER INSERT em quest_assignments: notificar user_id com título da missão quando auth.uid() for outra pessoa.
  2. Gatilho AFTER INSERT em weekly_challenges: notificar opponent_id.
  3. Respeitar user_wants_in_app_notification e usar os mesmos type/data do cliente (quest e challenge).
  4. Teste de contrato.
- **Escopo — NÃO fazer:** Não aplicar em produção; não avisar quem fez a própria ação.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo), `src/test/` (teste novo), `src/services/notificationsService.ts` (só leitura do formato).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] bunx vitest run do teste novo termina verde
  - [ ] db-migrate.yml mode=check verde na PR
  - [ ] CI verde na PR; merge só na mesma janela de E023, porque a tela publicada depende do banco
  - [ ] Inventário: item segue aberto até E023
- **Evidência a anexar:** PR com a migration e a saída do teste · **Rollback:** Fechar a PR sem aplicar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E023 — Aplicar os gatilhos de aviso e tirar as 3 gravações do navegador

- **Rastreio:** OBS-BK-04 (src/services/kudosService.ts:232), F190-A20 (planos/PLANO-190-ETAPAS-FRONTEND.md:7286), OBS-BK-02 (src/services/questsService.ts:195)
- **Onda / ordem:** onda 1 · depois de E021, E022 · paralelizável com E024–E026, E028
- **Objetivo de negócio:** Avisos de kudos, missão e desafio chegam de verdade.
- **Tipo:** código-front · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** No cliente restam kudosService.ts:254-289 (aviso e conquista), questsService.ts:205 e useWeeklyChallenge.ts:73-85. As chamadas de missão (kudosService.ts:276-277) ficam: só pedem a recontagem do banco.
- **Escopo — fazer:**
  1. Aplicar as duas migrations por db-migrate.yml mode=apply.
  2. Provar em BEGIN/ROLLBACK que 1 kudos, 1 atribuição e 1 desafio geram 1 notificação cada para o destinatário.
  3. Remover do cliente aviso e conquista do kudos e os avisos a terceiros.
  4. Ajustar kudosService.test.ts.
- **Escopo — NÃO fazer:** Não deixar cliente e gatilho avisando juntos depois da publicação.
- **Arquivos/objetos esperados:** `src/services/kudosService.ts`, `src/services/questsService.ts`, `src/hooks/useWeeklyChallenge.ts`, `src/test/kudosService.test.ts`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] SELECT count(*) em pg_trigger dos 2 gatilhos novos + o de kudos = 3
  - [ ] No BEGIN/ROLLBACK, notifications do destinatário sobe 1 por evento
  - [ ] rg "opponent_id" -A3 src/hooks/useWeeklyChallenge.ts não mostra notificationsService.create
  - [ ] Kudos feito com conta de teste em produção gera 1 linha type=kudos em notifications
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A20, OBS-BK-02, OBS-BK-04 → resolvido (E023)
- **Evidência a anexar:** Saída das consultas e link da PR · **Rollback:** DROP dos gatilhos por migration e reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E024 — Corrigir a edição de pergunta do quiz que desfaz o que se digita

- **Rastreio:** OBS-BK-01 (src/pages/QuizAdmin.tsx:82)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E019, E020, E023, E025
- **Objetivo de negócio:** Gestor consegue corrigir o enunciado.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** src/pages/QuizAdmin.tsx:82-90 roda durante a renderização: se form.question difere de editQuestion.question, refaz o formulário com o texto salvo. Cada tecla no enunciado é descartada (QuestionFormDialog.tsx:119).
- **Escopo — fazer:**
  1. Guardar o id já carregado (useState) e preencher o formulário só quando editingId muda e editQuestion.id === editingId.
  2. Limpar esse id ao fechar.
  3. Criar teste: abrir edição, digitar e conferir o texto e o payload salvo.
- **Escopo — NÃO fazer:** Não usar useEffect com setState direto (lint set-state-in-effect); não mudar a criação de pergunta.
- **Arquivos/objetos esperados:** `src/pages/QuizAdmin.tsx`, `src/test/quizAdminEdicao.test.tsx` (novo).
- **Checklist de conclusão:**
  - [ ] bunx vitest run src/test/quizAdminEdicao.test.tsx verde e vermelho sem a correção
  - [ ] rg "form.question !== editQuestion.question" src retorna 0
  - [ ] Em produção, alterar 1 pergunta em /quiz/admin e reabrir mostra o texto novo
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-BK-01 → resolvido (E024)
- **Evidência a anexar:** Saída do teste e texto antes/depois da pergunta · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E025 — Validar a recompensa da loja antes de gravar

- **Rastreio:** F190-A21 (planos/PLANO-190-ETAPAS-FRONTEND.md:7287)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E020, E023, E024, E026
- **Objetivo de negócio:** Nenhuma recompensa sem nome ou com preço inválido entra na loja.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** RewardFormDialog.tsx:108-111: "Salvar e criar outro" é type="button" e chama onSave sem passar pelo required do HTML. shopRewardSchema (validations.ts:219) existe com 0 usos; shop_rewards não tem CHECK em produção.
- **Escopo — fazer:**
  1. Usar shopRewardSchema.safeParse nos dois botões e mostrar o erro no campo com aria-invalid e foco no primeiro.
  2. Conferir categorias e raridades do schema com as do formulário.
  3. Remover de validations.ts os schemas com 0 usos: loginFormSchema, signupFormSchema, giveKudosSchema, quizQuestionWithOptionsSchema, trailModuleSchema, commentSchema, searchQuerySchema.
- **Escopo — NÃO fazer:** Não mudar a RPC de compra; não criar CHECK no banco aqui.
- **Arquivos/objetos esperados:** `src/components/shop-admin/RewardFormDialog.tsx`, `src/lib/validations.ts`, `src/test/recompensaValidada.test.tsx` (novo).
- **Checklist de conclusão:**
  - [ ] Teste: "Salvar e criar outro" com nome vazio não chama onSave e mostra "Nome do item"
  - [ ] Teste: preço 0 é recusado
  - [ ] rg -c "searchQuerySchema|commentSchema" src/lib/validations.ts retorna 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: F190-A21 → resolvido (E025)
- **Evidência a anexar:** Saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).
