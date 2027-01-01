# Onda 3: Fazer rodar o que deveria rodar (E074 a E080)

Objetivo: Rotinas, integrações e IA que existem e não têm prova de funcionamento. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E074 — Provar em produção as seis funções de IA com o provedor atual

- **Rastreio:** E02-L511, E02-L657, E05-L45, E05-L63, E05-L67, E06-L44
- **Onda / ordem:** onda 3 · depois de E001–E005 · paralelizável com E069–E072
- **Objetivo de negócio:** Dono sabe se os recursos de IA respondem antes de a equipe tentar.
- **Tipo:** verificação · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** ai-coach, ai-course-builder, churn-prediction, generate-quiz-questions, reward-approval-review e trail-recommendations chamam api.deepseek.com desde 21/12. api_request_logs, gravada por _shared/apiMetrics.ts, tem 0 linhas em 31/12: nenhuma chamada provada.
- **Escopo — fazer:**
  1. Com a conta de teste E2E admin, chamar cada função pela tela que a usa, uma vez, com conteúdo fictício.
  2. Descartar o que for gerado sem publicar.
  3. Registrar status, duração e requestId de cada uma.
  4. Falha vira item novo no inventário com a causa.
- **Escopo — NÃO fazer:** Não ler nem exibir a chave; não aprovar resgate nem publicar trilha ou pergunta; não usar dado de colaborador.
- **Arquivos/objetos esperados:** `docs/estado/05-edge-functions.md`.
- **Checklist de conclusão:**
  - [ ] api_request_logs tem ao menos 1 linha com status 200 por função testada, ou o erro registrado
  - [ ] Tabela no doc com 6 linhas: função, status, duração, data
  - [ ] SELECT confirma 0 trilha e 0 pergunta nova publicada pelo teste
  - [ ] Resultado registrado no plano e decisão de fluxo: provou, fecha; não provou, item novo com a causa
  - [ ] Inventário atualizado: os 6 IDs do rastreio → resolvido (E074)
- **Evidência a anexar:** Consulta de api_request_logs agrupada por função · **Rollback:** Nada a reverter; apagar o rascunho gerado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E075 — Provar um aviso no celular de ponta a ponta

- **Rastreio:** E06-L39 (estado/06:39)
- **Onda / ordem:** onda 3 · depois de E001–E005 · paralelizável com E069–E072
- **Objetivo de negócio:** Aviso no celular comprovado antes de a equipe ativar.
- **Tipo:** verificação · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** push_subscriptions = 0, push_notification_logs = 0 e push_outbox com 184 linhas skipped em 31/12. O dispatcher (cron #30) responde 200 e a PR #1236 ligou notificação à fila.
- **Escopo — fazer:**
  1. Com a conta E2E em Chrome real, ativar o aviso em produção.
  2. Gerar 1 notificação para essa conta por uma ação comum do app.
  3. Acompanhar push_outbox até sent e push_notification_logs.
  4. Remover o aparelho e conferir a revogação.
- **Escopo — NÃO fazer:** Não enviar campanha nem aviso para colaborador; não ler as chaves VAPID.
- **Arquivos/objetos esperados:** `docs/estado/06-integracoes.md`.
- **Checklist de conclusão:**
  - [ ] push_subscriptions tem 1 linha da conta de teste durante o teste e 0 ativa depois
  - [ ] push_outbox tem 1 linha sent criada no teste
  - [ ] Captura do aviso exibido pelo sistema operacional
  - [ ] Resultado registrado no plano e decisão de fluxo: provou, fecha; não provou, item novo com a causa
  - [ ] Inventário atualizado: E06-L39 → resolvido (E075)
- **Evidência a anexar:** Captura e consultas das 3 tabelas · **Rollback:** Remover a inscrição de teste · **Se travar:** registrar o erro aqui e parar (regra 11).

### E076 — Concluir as rotações pendentes dos itens P01 e INC

- **Rastreio:** OBS-E08-01, P01-a, INC-02, INC-03, INC-04
- **Onda / ordem:** onda 3 · depois de E001–E005 · paralelizável com E077–E079
- **Objetivo de negócio:** Os itens de rotação da auditoria ficam encerrados com prova.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D16
- **Contexto mínimo:** Itens P01-a, INC-02, INC-03, INC-04 e OBS-E08-01: rotação pendente, detalhe com o dono, fora do repositório público. Só o dono troca no painel; o agente confere sem ler valor algum.
- **Escopo — fazer:**
  1. Listar por nome quem usa cada credencial (segredos do GitHub, funções, Vercel, canal de administração).
  2. Dono troca nos painéis, na ordem do documento do incidente.
  3. Atualizar os segredos dependentes e publicar app e funções.
  4. Registrar a data nos dois documentos.
  5. Encerrar ou trocar a credencial de teste do item OBS-E08-01, conforme a decisão.
- **Escopo — NÃO fazer:** Não escrever valor em lugar nenhum; não trocar sem a lista de dependentes pronta.
- **Arquivos/objetos esperados:** `docs/incidente-migrate-helper.md`, `docs/pendencias/01-mcp-json-com-segredo.md`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Credencial antiga recusada (401) em cada serviço, conferido pelo dono
  - [ ] E2E Autenticado verde na main depois da troca
  - [ ] SELECT count(*) de cron.job_run_details com status failed na hora seguinte = 0
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: OBS-E08-01, P01-a, INC-02, INC-03, INC-04 → resolvido (E076)
- **Evidência a anexar:** Data da troca e códigos de resposta, sem valores · **Rollback:** Refazer a troca com nova credencial; a antiga não volta · **Se travar:** registrar o erro aqui e parar (regra 11).

### E077 — Trocar o cadastro de teste pelos colaboradores reais

- **Rastreio:** ZAPP-03 (docs/zapp-aviso-colaboradores.md:105-116,143-144), DADOS-01 (docs/plano-dados-reais-colaboradores.md:5-15), DADOS-02 (docs/plano-dados-reais-colaboradores.md:27-33)
- **Onda / ordem:** onda 3 · depois de E068 · paralelizável com E076, E078, E079
- **Objetivo de negócio:** Aviso individual chega a quem trabalha na empresa.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D17
- **Contexto mínimo:** colaboradores_sem_conta: 12 ativos com telefone fabricado; 0 de 8 perfis bate com ele; 12 falhas em 7 dias. Vínculo pessoa-departamento é a etapa E100.
- **Escopo — fazer:**
  1. Receber o cadastro do Departamento Pessoal pela integração ou arquivo do dono.
  2. Marcar as 12 linhas de teste como ativo=false.
  3. Inserir as reais com dp_colaborador_id e departamento.
  4. Conferir telefone contra o DP.
  5. Liberar o aviso individual e medir 24 h.
- **Escopo — NÃO fazer:** Não apagar linha; não pôr dado pessoal em PR, documento ou log.
- **Arquivos/objetos esperados:** `docs/plano-dados-reais-colaboradores.md`, colaboradores_sem_conta (⚠️ confirmar).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] SELECT count(*) WHERE ativo AND telefone_e164 com o prefixo de teste citado na fonte = 0
  - [ ] SELECT count(*) WHERE ativo AND dp_colaborador_id IS NULL = 0
  - [ ] Em 24 h, zapp_mensagens com canal contato e status enviado > 0 e colaborador_desconhecido = 0
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: ZAPP-03, DADOS-01, DADOS-02 → resolvido (E077)
- **Evidência a anexar:** Contagens antes e depois · **Rollback:** Reativar as 12 linhas e desativar as novas · **Se travar:** registrar o erro aqui e parar (regra 11).

### E078 — Ligar a medição de navegação no ambiente publicado

- **Rastreio:** OBS-E09-02 (estado/09:995)
- **Onda / ordem:** onda 3 · depois de E001–E005 · paralelizável com E076, E077, E079
- **Objetivo de negócio:** Painel de uso e teste A/B passam a ter dado.
- **Tipo:** config · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D18
- **Contexto mínimo:** trackEventos.ts:43 só coleta com VITE_ENABLE_ANALYTICS="true"; em 31/12 ux_events e ux_flow_events têm 0 linhas com 2 pessoas ativas em 7 dias. O endereço vai como padrão da rota, sem ids; Do-Not-Track desliga.
- **Escopo — fazer:**
  1. Com o sim do dono, definir VITE_ENABLE_ANALYTICS=true só em produção e publicar de novo.
  2. Registrar em docs/ux/kpis-navegacao.md a data de início e que não há expurgo de ux_events (rotinas de expurgo pausadas de propósito, #1080).
- **Escopo — NÃO fazer:** Não coletar texto digitado, nome ou e-mail; não ligar em preview.
- **Arquivos/objetos esperados:** `docs/ux/kpis-navegacao.md`, Vercel: (⚠️ confirmar).
- **Checklist de conclusão:**
  - [ ] SELECT count(*) FROM ux_events WHERE created_at > now() - interval '1 day' maior que 0 após 1 dia
  - [ ] Amostra de 20 linhas de ux_events sem uuid no caminho
  - [ ] CI verde e PR mergeada na `main`, ou ajuste no painel lido de volta com data
  - [ ] Deploy confirmado (id) e comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E09-02 → resolvido (E078)
- **Evidência a anexar:** Contagem antes e depois · **Rollback:** Voltar a variável para false e publicar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E079 — Ligar o Sentry no site e nas funções do servidor

- **Rastreio:** E06-L36, E06-L37, E06-L103, F190-A18, OBS-E09-19
- **Onda / ordem:** onda 3 · depois de E001–E005 · paralelizável com E076–E078
- **Objetivo de negócio:** Erro na tela do colaborador passa a avisar alguém.
- **Tipo:** config · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D19
- **Contexto mínimo:** main.tsx:26,36 e _shared/sentry.ts:7 só ligam com DSN. O filtro de dado pessoal já existe (src/lib/sentryPrivacidade.ts e limparEvento em sentry.ts:24; PRs #1081 e #1144). A leitura do bundle em 13/12 mostrou DSN vazio.
- **Escopo — fazer:**
  1. Com o sim do dono, criar os projetos site e funções no Sentry.
  2. Cadastrar VITE_SENTRY_DSN na Vercel (só produção) e SENTRY_DSN no Supabase.
  3. Republicar o site e as funções.
  4. Provocar 1 erro controlado no site e 1 numa função.
- **Escopo — NÃO fazer:** Não escrever DSN no código nem em doc; não ligar gravação de sessão; não mudar o filtro de privacidade.
- **Arquivos/objetos esperados:** Variáveis (⚠️ confirmar), `docs/estado/06-integracoes.md`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Sentry mostra 1 evento do site com release igual ao commit publicado
  - [ ] Sentry mostra 1 evento da função
  - [ ] Os 2 eventos não trazem nome, e-mail nem IP
  - [ ] CI verde e PR mergeada na `main`, ou ajuste no painel lido de volta com data
  - [ ] Deploy confirmado (id) e comportamento conferido em produção
  - [ ] Inventário atualizado: E06-L36, E06-L37, E06-L103, F190-A18, OBS-E09-19 → resolvido (E079)
- **Evidência a anexar:** Endereço dos 2 eventos e conferência do conteúdo · **Rollback:** Apagar as duas variáveis e republicar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E080 — Verificar em produção a onda 3

- **Rastreio:** todos os IDs fechados na onda 3 (28, ver matriz)
- **Onda / ordem:** onda 3 · depois de todas as etapas da onda · paralelizável com nenhuma
- **Objetivo de negócio:** Fazer rodar o que deveria rodar, com prova.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Evidências nas etapas da onda. Comparar com docs/plano-execucao-2026-12-25/retrato-inicial.md.
- **Escopo — fazer:**
  1. Repetir em produção os itens de checklist que falam de produção nas etapas da onda.
  2. Anotar o que ficou ⛔ e por qual decisão.
- **Escopo — NÃO fazer:** Não corrigir o que reprovar: reabrir a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`.
- **Checklist de conclusão:**
  - [ ] Etapas E068 a E079: cada uma ✅ ou ⛔ com a decisão que falta
  - [ ] Uma evidência de produção por etapa que mudou comportamento
  - [ ] `select count(*) from cron.job_run_details where status='failed' and start_time>now()-interval '24 hours'` não maior que no retrato inicial
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Tabela etapa × evidência · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).
