# Onda 5: Completar o que ficou pela metade (E122 a E131)

Objetivo: Funções úteis que param no meio do caminho. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E122 — Preparar a contagem do limite de uso no próprio banco

- **Rastreio:** E06-L51 (estado/06:51)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E120, E126–E128
- **Objetivo de negócio:** O uso de IA fica dentro do limite combinado.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** rate-limiter.ts:16,22 usa Upstash quando configurado (docs/estado/06, E06-L51). As funções SQL rate_limit_regra_efetiva e rate_limit_registrar já são chamadas (:176, :200) para registrar; rate_limit_logs tem 1 linha. Falta a contagem no banco.
- **Escopo — fazer:**
  1. Migration com função atômica de contagem por identificador e janela, só para service_role.
  2. Usar essa contagem quando não houver Upstash; memória só se o banco falhar.
  3. Teste em banco descartável com chamadas concorrentes.
  4. Se a função SQL não existir ainda, manter o comportamento atual sem erro.
- **Escopo — NÃO fazer:** Não aplicar; não contratar Upstash; não mudar os limites de rate_limit_rules; não alterar passkey-auth.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo), `supabase/functions/_shared/rate-limiter.ts`, `supabase/functions/_shared/rate-limiter_test.ts`, `scripts/db-tests/` (novo).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Banco descartável: 15 chamadas concorrentes com limite 10 liberam exatamente 10
  - [ ] has_function_privilege de anon e authenticated = false na função nova
  - [ ] deno test de rate-limiter: sem a função SQL, cai na memória e não lança erro
  - [ ] CI verde na PR; merge só na mesma janela de E123, porque a tela publicada depende do banco
  - [ ] Inventário: item segue aberto até E123
- **Evidência a anexar:** Saída do teste concorrente e do deno test · **Rollback:** Reverter a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E123 — Aplicar e comprovar em produção a contagem do limite de uso

- **Rastreio:** OBS-E05-05 (estado/05:87), E06-L51 (estado/06:51)
- **Onda / ordem:** onda 5 · depois de E122 · paralelizável com E126–E129
- **Objetivo de negócio:** O uso de IA fica dentro do limite combinado.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Depende da migration e do código preparados na etapa anterior. RATE_LIMITS.ai é 10 chamadas por minuto (_shared/rate-limiter.ts). O apply é por db-migrate.yml na main.
- **Escopo — fazer:**
  1. Rodar db-migrate.yml mode=apply na main.
  2. Confirmar que as funções foram republicadas.
  3. Com a conta E2E, fazer 11 chamadas em 1 minuto a uma função de limite 10 que não gaste IA (⚠ confirmar qual).
- **Escopo — NÃO fazer:** Não usar conta de colaborador; não baixar o limite para o teste.
- **Arquivos/objetos esperados:** `docs/estado/05-edge-functions.md`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] Ledger tem a versão nova
  - [ ] As 10 primeiras chamadas não devolvem 429 e a 11ª devolve
  - [ ] rate_limit_logs ganha linha do bloqueio
  - [ ] Run do db-migrate com success e versão no ledger
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E06-L51, OBS-E05-05 → resolvido (E123)
- **Evidência a anexar:** Lista dos 11 status e consulta do log · **Rollback:** Reverter a PR das funções; a função SQL fica sem uso · **Se travar:** registrar o erro aqui e parar (regra 11).

### E124 — Preparar no banco o pagamento do combo e as medalhas alcançáveis

- **Rastreio:** P17-b (supabase/migrations/20261243010000_conquista_desbloqueada_no_servidor.sql:99-146)
- **Onda / ordem:** onda 5 · depois de E027 · paralelizável com E126–E129
- **Objetivo de negócio:** Combo passa a valer XP de verdade, com teto de 2x.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D02
- **Contexto mínimo:** Proposta em docs/pendencias/17-combo-pago-pelo-banco.sql; última economy_credit no repo é a de 20261294000000; conquistas pedem 2 e 3 (20261243010000:145-146). Só se D02 = A.
- **Escopo — fazer:**
  1. Comparar a proposta com pg_get_functiondef de economy_credit em produção e trazer qualquer diferença.
  2. Criar migration nova com a função e o par .down.sql em supabase/rollbacks.
  3. Na mesma migration, pôr combo_fogo_azul no teto de 2x (ou outra condição de ações do dia).
  4. Rodar scripts/db-tests/combo-no-servidor.sql em banco descartável.
- **Escopo — NÃO fazer:** Não aplicar em produção nem recalcular XP passado.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_combo_pago.sql`, `supabase/rollbacks/<nova>_combo_pago.down.sql`, `scripts/db-tests/combo-no-servidor.sql`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Teste de banco: 3ª ação paga 1,5x e 5ª paga 2x a base
  - [ ] Teste de banco: power-up 2x e combo 2x juntos pagam 2x, não 4x
  - [ ] Teste de banco: repetir o mesmo fato credita 0
  - [ ] node scripts/db-audit/check-migration-drift.mjs sai com código 0
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E125
- **Evidência a anexar:** Saída do teste de banco no corpo da PR · **Rollback:** Fechar a PR; nada foi aplicado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E125 — Aplicar o combo pago em produção e mostrar as duas faixas na tela

- **Rastreio:** P17-a (pendencias/17-combo-pago-pelo-banco.md:17-21), P17-b (supabase/migrations/20261243010000_conquista_desbloqueada_no_servidor.sql:99-146)
- **Onda / ordem:** onda 5 · depois de E124 · paralelizável com E127–E130
- **Objetivo de negócio:** Quem faz 3 ou mais ações no dia recebe o bônus anunciado.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D02
- **Contexto mínimo:** Depende da migration da etapa anterior aprovada; aplicação pelo workflow db-migrate.yml.
- **Escopo — fazer:**
  1. Rodar db-migrate.yml mode=check e depois mode=apply.
  2. Provar em transação com ROLLBACK três créditos no mesmo dia para uma conta de teste.
  3. Voltar a mostrar no ComboIndicator a escada com 1,5x e 2x.
- **Escopo — NÃO fazer:** Não deixar crédito de teste gravado.
- **Arquivos/objetos esperados:** `src/components/ComboIndicator.tsx`, `docs/pendencias/17-combo-pago-pelo-banco.md`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] SELECT prosrc ~ 'v_acoes >= 3' FROM pg_proc WHERE proname='economy_credit' = true
  - [ ] Transação de prova: 3º crédito com amount = 1,5x a base e ROLLBACK
  - [ ] Depois do ROLLBACK, contagem de economy_grants igual à de antes
  - [ ] Run do db-migrate com success e versão no ledger
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: P17-a, P17-b → resolvido (E125)
- **Evidência a anexar:** Consulta e transação de prova coladas no documento 17 · **Rollback:** Aplicar o .down.sql e reverter a tela · **Se travar:** registrar o erro aqui e parar (regra 11).

### E126 — Criar a tela de ciclos da pesquisa contínua para o administrador

- **Rastreio:** E02-L622 (estado/02:622)
- **Onda / ordem:** onda 5 · depois de E085 · paralelizável com E119, E122–E124
- **Objetivo de negócio:** Pesquisa não morre em 31/12: o RH abre e prorroga ciclos.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D25
- **Contexto mínimo:** O único ciclo (engagement_cycles=1) terminou em 31/12/2026 23:59 UTC e nenhuma tela cria ou prorroga: engagement_cycles só aparece em types.ts. ClimateDiagnostics é da rota /engajamento/diagnostico (App.tsx:322).
- **Escopo — fazer:**
  1. Na página do diagnóstico, seção "Ciclos" visível só para admin.
  2. Listar ciclos com respostas/atribuições, botões Prorrogar e Encerrar com confirmação.
  3. Formulário Novo ciclo: título, datas, perguntas por pessoa, departamento.
  4. Avisar quando o ciclo ativo termina em até 7 dias.
- **Escopo — NÃO fazer:** Não abrir ciclo em produção além do teste, que deve ser encerrado.
- **Arquivos/objetos esperados:** `src/components/engagement/admin/CiclosPanel.tsx` (novo), `src/pages/ClimateDiagnostics.tsx`, `src/test/ciclosDaPesquisa.test.tsx` (novo).
- **Checklist de conclusão:**
  - [ ] `bunx vitest run src/test/ciclosDaPesquisa.test.tsx` cobre criar, prorrogar e gestor sem a seção
  - [ ] Em produção, admin E2E cria um ciclo de teste, prorroga 1 dia e encerra: engagement_cycles registra ends_at novo e status final
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L622 → resolvido (E126)
- **Evidência a anexar:** Captura e consulta antes/depois · **Rollback:** Reverter a PR. Restaurar ends_at anotado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E127 — Criar a tela do banco de perguntas ligadas aos 28 fatores

- **Rastreio:** E02-L625 (estado/02:625)
- **Onda / ordem:** onda 5 · depois de E085 · paralelizável com E122–E125
- **Objetivo de negócio:** Ranking de fatores e NR-1 passam a ter de onde tirar dado.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D25
- **Contexto mínimo:** engagement_question_pool tem 6 perguntas com factor_id nulo; engagement_factors=28 e nr1_factor_mappings=22. FactorRanking e a matriz NR-1 agregam por fator, logo ficam vazios.
- **Escopo — fazer:**
  1. Seção "Perguntas" ao lado de Ciclos, só para admin.
  2. Lista com pilar, fator, formato e situação; filtro "sem fator".
  3. Formulário com fator obrigatório, pilar preenchido pelo fator e formato de resposta.
  4. Importar CSV com prévia e erro por linha.
  5. Mostrar cobertura: fatores com pergunta / 28.
- **Escopo — NÃO fazer:** Não alterar pergunta que já tem resposta: duplicar e desativar.
- **Arquivos/objetos esperados:** `src/components/engagement/admin/PerguntasPanel.tsx` (novo), `src/pages/ClimateDiagnostics.tsx`, `src/test/perguntasDaPesquisa.test.tsx` (novo).
- **Checklist de conclusão:**
  - [ ] `bunx vitest run src/test/perguntasDaPesquisa.test.tsx` cobre fator obrigatório e CSV com linha inválida
  - [ ] Em produção, a cobertura exibida = `select count(distinct factor_id) from engagement_question_pool where is_active`
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L625 → resolvido (E127)
- **Evidência a anexar:** Saída do teste e captura · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E128 — Enviar os mapas de código ao Sentry sem publicá-los no site

- **Rastreio:** E07-L255 (estado/07:255)
- **Onda / ordem:** onda 5 · depois de E079 · paralelizável com E122–E125
- **Objetivo de negócio:** Erro recebido aponta arquivo e linha, não código comprimido.
- **Tipo:** config · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D19
- **Contexto mínimo:** vite.config.ts:227-229 mantém sourcemap: false porque não há envio e o mapa sairia junto do site. package.json:72 tem @sentry/react 11.28. VITE_APP_VERSION já sai do commit da Vercel.
- **Escopo — fazer:**
  1. Incluir o plugin oficial do Sentry para Vite, ativo só quando o token existir no ambiente.
  2. Gerar mapa oculto só nesse caso e apagar os .map do dist depois do envio.
  3. Cadastrar o token na Vercel, sem prefixo VITE_.
  4. Documentar o nome da variável em .env.example.
  5. Provocar um erro de teste e conferir release e nome da rota.
- **Escopo — NÃO fazer:** Não publicar .map; não quebrar o build sem token.
- **Arquivos/objetos esperados:** `vite.config.ts`, `package.json`, `bun.lock`, `.env.example`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] bun run build sem token termina com 0 e find dist -name "*.map" devolve 0
  - [ ] Build com token: find dist -name "*.map" devolve 0
  - [ ] Um erro de teste no Sentry mostra caminho src/ e linha
  - [ ] CI verde e PR mergeada na `main`, ou ajuste no painel lido de volta com data
  - [ ] Deploy confirmado (id) e comportamento conferido em produção
  - [ ] Inventário atualizado: E07-L255 → resolvido (E128)
- **Evidência a anexar:** Captura do erro legível e saída dos dois builds · **Rollback:** Remover o token e reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E129 — Redigir o banco de perguntas que cobre os 28 fatores

- **Rastreio:** OBS-E02M-04 (estado/02:622)
- **Onda / ordem:** onda 5 · depois de E001–E005 · paralelizável com E123–E125
- **Objetivo de negócio:** Conteúdo pronto para o dono aprovar.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D25
- **Contexto mínimo:** Hoje: 6 perguntas em 4 dos 10 pilares. engagement_factors traz key, name, description e pillar dos 28 fatores; formatos aceitos estão em AnswerInput.tsx.
- **Escopo — fazer:**
  1. Escrever de 1 a 2 perguntas por fator (28 a 56), em português simples e sem jargão.
  2. Formato CSV: codigo, pergunta, ajuda, pilar, fator, formato, invertida, peso.
  3. Marcar as que alimentam risco NR-1 via nr1_factor_mappings.
  4. Não perguntar sobre saúde ou dado pessoal identificável.
- **Escopo — NÃO fazer:** Não gravar nada no banco.
- **Arquivos/objetos esperados:** `docs/conteudo/pesquisa-continua-perguntas.csv` (novo).
- **Checklist de conclusão:**
  - [ ] Script de conferência: todo valor da coluna fator existe em engagement_factors.key e os 28 aparecem ao menos 1 vez
  - [ ] 0 códigos repetidos e 0 perguntas com mais de 140 caracteres
  - [ ] CI verde e PR mergeada na `main`
  - [ ] Inventário atualizado: OBS-E02M-04 → resolvido (E129)
- **Evidência a anexar:** Saída da conferência e link da PR · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E130 — Carregar as perguntas aprovadas e abrir o primeiro ciclo de 2027

- **Rastreio:** E02-L633 (estado/02:633)
- **Onda / ordem:** onda 5 · depois de E013, E126, E127, E129 · paralelizável com E125
- **Objetivo de negócio:** Pesquisa, clima por fator e NR-1 começam a receber dado real.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D25
- **Contexto mínimo:** Depende da aprovação do dono ao CSV de E129. O ciclo anterior venceu em 31/12/2026; send_engagement_reminders avisa toda segunda quem tem pergunta pendente.
- **Escopo — fazer:**
  1. Importar o CSV aprovado pela tela de perguntas.
  2. Desativar as 6 perguntas sem fator.
  3. Encerrar o ciclo antigo e criar o de 2027 com as datas aprovadas.
  4. Responder com o usuário E2E e apagar a resposta de teste.
- **Escopo — NÃO fazer:** Não alterar o texto aprovado.
- **Arquivos/objetos esperados:** `docs/conteudo/pesquisa-continua-perguntas.csv` (⚠️ confirmar).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] `select count(distinct factor_id) from engagement_question_pool where is_active` = 28
  - [ ] `select count(*) from engagement_cycles where status='active' and ends_at>now()` = 1
  - [ ] /engajamento do E2E mostra perguntas do ciclo novo
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: E02-L633 → resolvido (E130)
- **Evidência a anexar:** Consultas e captura · **Rollback:** Reativar as 6 perguntas, desativar as novas e reabrir o ciclo antigo · **Se travar:** registrar o erro aqui e parar (regra 11).

### E131 — Verificar em produção a onda 5

- **Rastreio:** todos os IDs fechados na onda 5 (34, ver matriz)
- **Onda / ordem:** onda 5 · depois de todas as etapas da onda · paralelizável com nenhuma
- **Objetivo de negócio:** Completar o que ficou pela metade, com prova.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Evidências nas etapas da onda. Comparar com docs/plano-execucao-2026-12-25/retrato-inicial.md.
- **Escopo — fazer:**
  1. Repetir em produção os itens de checklist que falam de produção nas etapas da onda.
  2. Anotar o que ficou ⛔ e por qual decisão.
- **Escopo — NÃO fazer:** Não corrigir o que reprovar: reabrir a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`.
- **Checklist de conclusão:**
  - [ ] Etapas E103 a E130: cada uma ✅ ou ⛔ com a decisão que falta
  - [ ] Uma evidência de produção por etapa que mudou comportamento
  - [ ] `select count(*) from cron.job_run_details where status='failed' and start_time>now()-interval '24 hours'` não maior que no retrato inicial
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Tabela etapa × evidência · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).
