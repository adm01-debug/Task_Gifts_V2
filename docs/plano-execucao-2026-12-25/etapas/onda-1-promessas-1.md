# Onda 1: Parar de prometer o que o sistema não cumpre (E006 a E015)

Objetivo: Erro ou promessa falsa que o colaborador vê, regra de leitura das pesquisas e a porta do Promo 360, que estreia em 05/01/2027. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

Linha cheia = depende de; linha tracejada = espera a decisão do dono.

```mermaid
graph LR
  E006 --> E007
  E007 --> E008
  E012 --> E013
  E015 --> E016
  E019 --> E020
  E021 --> E023
  E022 --> E023
  D01{{D01}} -.-> E008
  D02{{D02}} -.-> E027
  D03{{D03}} -.-> E028
  D04{{D04}} -.-> E029
  D05{{D05}} -.-> E030
  D06{{D06}} -.-> E031
  D07{{D07}} -.-> E032
  D08{{D08}} -.-> E033
  D09{{D09}} -.-> E034
  D10{{D10}} -.-> E035
  resto[todas as etapas da onda] --> E036
```

### E006 — Preparar a troca dos links quebrados da porta do Promo 360

- **Rastreio:** I360-02 (docs/contratos/indicadores-360/gifts.md:51), I360-04 (docs/contratos/indicadores-360/gifts.md:7-32,61-65)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E010, E011, E014, E015
- **Objetivo de negócio:** Quem clica num número do Gifts no Promo 360 cai na tela certa.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** indicadores_360_gifts devolve /quests, /kudos e /trilhas (20261302110000:84-201). Rotas reais: /manager?tab=quests, /feed e /trails (App.tsx:280). A chamada hoje é pela função indicadores-360 com Bearer.
- **Escopo — fazer:**
  1. Partir de pg_get_functiondef da função viva e criar migration trocando só referencia_abrir.
  2. Tirar ?filtro= (nenhuma tela lê esse parâmetro).
  3. Criar o .down.sql.
  4. Teste que cruza cada referencia_abrir com as rotas de App.tsx.
  5. Atualizar o contrato: transporte pela função, estado publicado e rotas novas.
- **Escopo — NÃO fazer:** Não mudar códigos, valores ou data de estreia.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_rotas_indicadores_360.sql`, `supabase/rollbacks/<nova>_rotas_indicadores_360.down.sql`, `src/test/portaIndicadores360.test.ts`, `docs/contratos/indicadores-360/gifts.md`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Teste novo falha com a definição atual e passa com a nova
  - [ ] scripts/db-tests/porta-indicadores-360.sql passa em banco descartável
  - [ ] grep -c "ainda não responde em produção" docs/contratos/indicadores-360/gifts.md = 0
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E007
- **Evidência a anexar:** Diff da função e saída dos testes · **Rollback:** Fechar a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E007 — Aplicar em produção os links corrigidos da porta do Promo 360

- **Rastreio:** OBS-I360-01 (função viva indicadores_360_gifts), I360-02 (docs/contratos/indicadores-360/gifts.md:51), I360-04 (docs/contratos/indicadores-360/gifts.md:7-32,61-65)
- **Onda / ordem:** onda 1 · depois de E006 · paralelizável com E009–E011, E014
- **Objetivo de negócio:** Links funcionando antes da estreia de 05/01/2027.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Aplicação da migration preparada na etapa anterior pelo workflow db-migrate.yml.
- **Escopo — fazer:**
  1. Rodar mode=check e mode=apply.
  2. Conferir a definição viva da função.
- **Escopo — NÃO fazer:** Não chamar a porta com chave de outra pessoa.
- **Arquivos/objetos esperados:** `.github/workflows/db-migrate.yml` (só executar).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] SELECT prosrc ~ '''/quests|''/kudos|''/trilhas' FROM pg_proc WHERE proname='indicadores_360_gifts' = false
  - [ ] Ledger com a versão nova em supabase_migrations.schema_migrations
  - [ ] Run do db-migrate com success e versão no ledger
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: I360-02, OBS-I360-01, I360-04 → resolvido (E007)
- **Evidência a anexar:** Link do run e resultado da consulta · **Rollback:** Aplicar o .down.sql · **Se travar:** registrar o erro aqui e parar (regra 11).

### E008 — Cadastrar a chave do Promo 360 e provar a primeira leitura

- **Rastreio:** I360-03 (docs/contratos/indicadores-360/gifts.md:65)
- **Onda / ordem:** onda 1 · depois de E007 · paralelizável com E009–E012
- **Objetivo de negócio:** Os números do Gifts chegam ao painel do dono na estreia.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D01
- **Contexto mínimo:** indicadores_360_chaves tem 0 linhas; a tela /admin/chaves-360 cadastra e guarda só o resumo da chave. Números contam a partir de 05/01/2027.
- **Escopo — fazer:**
  1. Administrador cria a chave em /admin/chaves-360 e a guarda no cofre do Promo 360.
  2. Conferir a chamada feita pelo Promo 360 depois de 05/01.
  3. Registrar data e resultado no contrato.
- **Escopo — NÃO fazer:** Não copiar a chave para conversa, PR ou documento.
- **Arquivos/objetos esperados:** `docs/contratos/indicadores-360/gifts.md`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] SELECT count(*) FROM indicadores_360_chaves = 1
  - [ ] SELECT count(*) FROM indicadores_360_chaves WHERE ultimo_acesso_em IS NOT NULL = 1
  - [ ] Chamada sem chave responde 401
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: I360-03 → resolvido (E008)
- **Evidência a anexar:** Contagens e data do primeiro acesso (sem a chave) · **Rollback:** Desligar a chave na mesma tela · **Se travar:** registrar o erro aqui e parar (regra 11).

### E009 — Esconder os atalhos de /security de quem não é admin

- **Rastreio:** OBS-E01-06 (estado/01:292)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E007, E008, E012, E013
- **Objetivo de negócio:** Colaborador não cai mais em "Acesso Negado" pela engrenagem do perfil.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Profile.tsx:221-228 (engrenagem) e CommandPalette.tsx:175 levam todos a /security, rota de admin (App.tsx:272). 2FA e passkeys já estão no Perfil (:308-309). SidebarFooter.tsx:21-24 já filtra pelo minRole do manifesto.
- **Escopo — fazer:**
  1. Na engrenagem, admin segue para /security; os demais rolam até o bloco Segurança do próprio Perfil (id novo).
  2. Na paleta, aplicar o mesmo minRole do manifesto a todos os destinos de navegação.
  3. Usar rolarParaOAlvoDoHash (lib/deepLink), já importado no Perfil ; teste com papel user e admin.
- **Escopo — NÃO fazer:** Não abrir /security a colaborador.
- **Arquivos/objetos esperados:** `src/pages/Profile.tsx`, `src/components/CommandPalette.tsx`, `src/test/` (novo teste).
- **Checklist de conclusão:**
  - [ ] Teste: papel user não vê "Segurança" na paleta e a engrenagem não chama navigate("/security")
  - [ ] Teste: admin mantém os dois atalhos
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E01-06 → resolvido (E009)
- **Evidência a anexar:** PR e saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E010 — Mostrar e gravar as perguntas do ciclo ao responder feedback 360

- **Rastreio:** OBS-E02-20 (estado/02:308)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E006–E008, E011
- **Objetivo de negócio:** As respostas passam a trazer o que o RH perguntou.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Feedback.tsx:57-73 envia answers: {}; o diálogo (a partir de :179) só tem nota, pontos fortes e melhorias. O ciclo ativo tem 4 perguntas (2 rating, 2 text). feedback_responses.answers já existe; há 8 pedidos e 0 respostas.
- **Escopo — fazer:**
  1. Renderizar activeRequest.cycle.questions por tipo (rating 1-5, text, select), agrupadas por category.
  2. Bloquear envio se faltar pergunta required, com erro no campo.
  3. Enviar answers como {id: valor}.
  4. Ciclo sem perguntas mantém o formulário atual.
- **Escopo — NÃO fazer:** Não mudar tabela nem policy.
- **Arquivos/objetos esperados:** `src/pages/Feedback.tsx`, `src/components/feedback/PerguntasDoCiclo.tsx` (novo), `src/test/feedback360Flow.test.tsx`.
- **Checklist de conclusão:**
  - [ ] Teste: submitFeedback recebe answers com q1 e q2 preenchidos
  - [ ] Teste: q1 obrigatória vazia impede o envio
  - [ ] rg "answers: \{\}" src/pages = 0
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02-20 → resolvido (E010)
- **Evidência a anexar:** PR e saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E011 — Fazer a escada do Show do Milhão mostrar só o prêmio alcançável

- **Rastreio:** E02-L504 (estado/02:504), E02-L505 (estado/02:505)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E006–E008, E010
- **Objetivo de negócio:** Colaborador joga sabendo o que pode ganhar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** DailyQuiz.tsx:90 corta em 8 perguntas e há 6 ativas; MillionaireHelpers.tsx:12 mostra 15 degraus até 1M; quiz_registrar_score dá no máximo ladder[6]=2.000; :138 só festeja quem faz 1M. :34 e :77 engolem a falha da ajuda.
- **Escopo — fazer:**
  1. PrizeLadder recebe o total de perguntas e mostra só esses degraus.
  2. Trocar slice(0, 8) por slice(0, 15).
  3. Quem acerta todas vê "Você acertou todas!".
  4. Trocar "Prêmio final 🪙" por "Pontuação final" em pontos.
  5. Se plateia ou ligação falhar, avisar e devolver a ajuda.
- **Escopo — NÃO fazer:** Não mudar PRIZE_LADDER nem a RPC; não creditar moeda.
- **Arquivos/objetos esperados:** `src/pages/DailyQuiz.tsx`, `src/components/quiz/MillionaireHelpers.tsx`, `src/components/quiz/MillionaireQuiz.tsx`, `src/test/showDoMilhaoEscada.test.tsx` (novo).
- **Checklist de conclusão:**
  - [ ] `bunx vitest run src/test/showDoMilhaoEscada.test.tsx`: 6 perguntas → 6 degraus, topo 2K; todas certas → "Você acertou todas!"; falha da ajuda → botão habilitado
  - [ ] Em produção, /quiz → Show do Milhão não contém "1M" com 6 perguntas ativas
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L504, E02-L505 → resolvido (E011)
- **Evidência a anexar:** Saída do teste e captura · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E012 — Preparar o ajuste de confidencialidade das respostas de pesquisas e opiniões

- **Rastreio:** OBS-E02M-03 (estado/02:622)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E008, E009, E014, E015
- **Objetivo de negócio:** Regra de leitura das respostas definida antes da primeira resposta real.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Item OBS-E02M-03: detalhe com o dono; reconfirmar antes de mexer. engagement_answers=0 e opinions=0 em 31/12, então não há dado a migrar. Telas: ContinuousSurveyWidget.tsx:174 e OpinionComposer.tsx:158-166.
- **Escopo — fazer:**
  1. Listar em pg_policies e nos grants as regras atuais das tabelas de resposta.
  2. Escrever a migration com a regra de leitura por papel combinada no item.
  3. Confirmar que as RPCs get_engagement_* e a lista de opiniões continuam funcionando.
  4. Cobrir com teste por papel em scripts/db-tests.
- **Escopo — NÃO fazer:** Não aplicar em produção; não descrever o caso em PR pública além do ID.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_confidencialidade_respostas.sql`, `scripts/db-tests/confidencialidade-respostas.sql` (novo).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Teste em Postgres descartável: cada papel recebe exatamente o previsto (colaborador, gestor, admin)
  - [ ] `bunx vitest run` dos testes de opinião e engajamento passa
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E013
- **Evidência a anexar:** Log do teste por papel · **Rollback:** Fechar a PR sem aplicar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E013 — Aplicar e provar o ajuste de confidencialidade das respostas

- **Rastreio:** OBS-E02M-08 (estado/02:622), OBS-E02M-03 (estado/02:622)
- **Onda / ordem:** onda 1 · depois de E012 · paralelizável com E009, E014–E016
- **Objetivo de negócio:** Regra de leitura em vigor antes da primeira resposta real.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Migration de E012. Deve entrar antes de carregar perguntas novas (E130), enquanto as tabelas estão vazias.
- **Escopo — fazer:**
  1. Guardar as políticas atuais (pg_policies) no registro.
  2. Aplicar pelo fluxo do repositório.
  3. Repetir a prova por papel em transação com ROLLBACK.
- **Escopo — NÃO fazer:** Não apagar resposta nem mudar o mínimo de 5 respondentes.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_confidencialidade_respostas.sql`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Prova por papel em produção (BEGIN…ROLLBACK) dá o mesmo resultado do teste local
  - [ ] /engajamento/diagnostico e /engajamento/opinioes abrem sem erro com o usuário E2E
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: OBS-E02M-03, OBS-E02M-08 → resolvido (E013)
- **Evidência a anexar:** Tabela papel × resultado, sem dado pessoal · **Rollback:** Reaplicar as políticas guardadas · **Se travar:** registrar o erro aqui e parar (regra 11).

### E014 — Mostrar na pesquisa contínua a cobertura real de pilares e perguntas

- **Rastreio:** OBS-E02M-02 (estado/02:622)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E006, E007, E012, E013
- **Objetivo de negócio:** Página promete só o que a pesquisa entrega.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** src/pages/ContinuousEngagement.tsx:19-21 diz "10 pilares e 28 fatores" e "cobre todo o diagnóstico". O banco tem 6 perguntas ativas em 4 pilares, nenhuma ligada a fator.
- **Escopo — fazer:**
  1. Trocar o card fixo por contagem lida de engagement_question_pool (SELECT já liberado): "{n} perguntas em {p} pilares".
  2. Se a leitura falhar, mostrar só "Perguntas curtas em rodízio".
- **Escopo — NÃO fazer:** Não mudar o sorteio de perguntas.
- **Arquivos/objetos esperados:** `src/pages/ContinuousEngagement.tsx`, `src/services/continuousEngagementService.ts`, `src/hooks/useContinuousEngagement.ts`, `src/test/coberturaDaPesquisa.test.tsx` (novo).
- **Checklist de conclusão:**
  - [ ] `rg -n "28 fatores" src/pages/ContinuousEngagement.tsx` retorna 0
  - [ ] `bunx vitest run src/test/coberturaDaPesquisa.test.tsx` cobre contagem e falha
  - [ ] Em produção, /engajamento mostra o número igual a `select count(*) from engagement_question_pool where is_active`
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02M-02 → resolvido (E014)
- **Evidência a anexar:** Saída do teste, consulta e captura · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E015 — Publicar e despublicar trilha na página da trilha

- **Rastreio:** E03-L195 (estado/03:195), OBS-E03-01 (estado/03:221-296)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E006, E012, E013, E017
- **Objetivo de negócio:** O treinamento criado pelo gestor (à mão ou por IA) passa a chegar ao time.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** TrailFormDialog.tsx:68 grava status draft e :99 promete "só aparece depois de publicada". Não há botão: useUpdateTrail (useTrails.ts:250) tem 0 importadores. TrailDetail.tsx:167 já calcula canAuthor. RLS de UPDATE: autor ou admin.
- **Escopo — fazer:**
  1. Em TrailDetail, ao lado de "Editar módulos" (:354), mostrar selo Rascunho/Publicada e botão Publicar ou Voltar a rascunho com useUpdateTrail({id, updates:{status}}).
  2. Exigir 1 módulo ou mais para publicar, com aviso.
  3. Após criar em TrailFormDialog, navegar para /trails/<id>.
  4. Dar onError com showErrorToast a useUpdateTrail.
- **Escopo — NÃO fazer:** Não mexer em RLS nem publicar trilha de ninguém.
- **Arquivos/objetos esperados:** `src/pages/TrailDetail.tsx`, `src/components/trails/TrailFormDialog.tsx`, `src/hooks/useTrails.ts`.
- **Checklist de conclusão:**
  - [ ] `rg -n "useUpdateTrail" src/pages/TrailDetail.tsx` devolve 1 ou mais
  - [ ] Teste vitest: com 0 módulo, Publicar fica desabilitado; com 1, chama updateTrail com status published
  - [ ] Em produção, trilha de teste publicada aparece em /trails para outra conta; ao voltar a rascunho, some
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L195, OBS-E03-01 → resolvido (E015)
- **Evidência a anexar:** Capturas do rascunho e da trilha publicada na lista · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).
