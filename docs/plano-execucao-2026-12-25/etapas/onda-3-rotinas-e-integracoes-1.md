# Onda 3: Fazer rodar o que deveria rodar (E068 a E073)

Objetivo: Rotinas, integrações e IA que existem e não têm prova de funcionamento. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

Linha cheia = depende de; linha tracejada = espera a decisão do dono.

```mermaid
graph LR
  E069 --> E070
  E071 --> E072
  E068 --> E077
  D16{{D16}} -.-> E076
  D17{{D17}} -.-> E077
  D18{{D18}} -.-> E078
  D19{{D19}} -.-> E079
  resto[todas as etapas da onda] --> E080
```

### E068 — Conferir o canal do Zapp e o grupo de RH pelo diagnóstico do sistema

- **Rastreio:** ZAPP-04 (docs/zapp-aviso-colaboradores.md:42-48,108-116,140-142), ZAPP-05 (docs/zapp-aviso-colaboradores.md:132)
- **Onda / ordem:** onda 3 · depois de E001–E005 · paralelizável com E069–E072
- **Objetivo de negócio:** Saber se o aviso individual já pode funcionar.
- **Tipo:** verificação · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Em 22/12 a consulta de lista do Zapp respondia 500 por coluna ausente no banco dele; o grupo de RH tinha 1 participante.
- **Escopo — fazer:**
  1. Rodar a ação diagnosticar em /admin?tab=mensagens.
  2. Se falhar, registrar o erro e abrir a correção no repositório do Zapp.
  3. Pedir ao responsável a contagem de participantes do grupo de RH.
  4. Registrar no documento.
- **Escopo — NÃO fazer:** Não enviar mensagem de teste a colaborador; não alterar o banco do Zapp por aqui.
- **Arquivos/objetos esperados:** `docs/zapp-aviso-colaboradores.md`.
- **Checklist de conclusão:**
  - [ ] diagnosticar responde ok:true, ou o erro exato fica registrado com link da correção no Zapp
  - [ ] Número de participantes do grupo de RH registrado (só a contagem)
  - [ ] Resultado registrado no plano e decisão de fluxo: provou, fecha; não provou, item novo com a causa
  - [ ] Inventário atualizado: ZAPP-04, ZAPP-05 → resolvido (E068)
- **Evidência a anexar:** Resposta do diagnóstico, sem telefone ou nome · **Rollback:** Não há mudança a desfazer · **Se travar:** registrar o erro aqui e parar (regra 11).

### E069 — Preparar a republicação das tabelas em tempo real

- **Rastreio:** OBS-E01-17 (estado/01:128)
- **Onda / ordem:** onda 3 · depois de E001–E005 · paralelizável com E068, E073–E075
- **Objetivo de negócio:** Lista exata e segura pronta para religar avisos ao vivo.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Em produção supabase_realtime não tem nenhuma tabela, embora 14 migrations façam ADD TABLE. Assinam postgres_changes: notifications, kudos, direct_duels, weekly_challenges, quiz_scores, activity_comments, activity_reactions, department_war_contributions, user_leagues, league_history, seasonal_events, user_seasonal_progress, organizations, password_reset_requests, security_alerts, blocked_ips, login_attempts, new_device_alerts, audit_logs.
- **Escopo — fazer:**
  1. Para cada tabela, conferir RLS ligada e policy de SELECT que não exponha linha alheia; montar a tabela de decisão na PR.
  2. Migration idempotente: ADD TABLE só se ausente em pg_publication_tables.
  3. Deixar de fora login_attempts e audit_logs.
  4. Teste que compara tabelas assinadas em src com a lista da migration.
- **Escopo — NÃO fazer:** Não aplicar. Não publicar tabela sem RLS.
- **Arquivos/objetos esperados:** `supabase/migrations/` (nova), `src/test/realtimePublicacao.test.ts` (novo).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Teste falha se um hook assinar tabela fora da lista ou das exceções
  - [ ] PR traz a tabela de decisão com todas as assinadas
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E070
- **Evidência a anexar:** PR com a tabela de decisão e o teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E070 — Aplicar a publicação das tabelas em tempo real

- **Rastreio:** OBS-E01-21 (estado/01:128), OBS-E01-17 (estado/01:128)
- **Onda / ordem:** onda 3 · depois de E069 · paralelizável com E068, E073–E075
- **Objetivo de negócio:** Sino, kudos, duelos e placares voltam a atualizar sozinhos.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Depende da E069. Em 31/12 supabase_realtime tinha 0 tabelas. O polling foi retirado (teste pollingSemRealtime122) contando com o tempo real, então hoje as telas só mudam ao recarregar.
- **Escopo — fazer:**
  1. db-migrate em check e conferir que só esta versão falta.
  2. Rodar apply.
  3. Com uma conta de teste, criar uma notificação e observar o sino sem recarregar.
- **Escopo — NÃO fazer:** Não reativar polling nos hooks que assinam tempo real.
- **Arquivos/objetos esperados:** `.github/workflows/db-migrate.yml` (só execução).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] select tablename from pg_publication_tables where pubname='supabase_realtime' devolve a lista da E069
  - [ ] Notificação de teste chega ao sino em até 5 s sem recarregar
  - [ ] Run do db-migrate com success e versão no ledger
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E01-17, OBS-E01-21 → resolvido (E070)
- **Evidência a anexar:** Saída da consulta e vídeo ou log do evento recebido · **Rollback:** ALTER PUBLICATION supabase_realtime DROP TABLE das tabelas incluídas, por migration · **Se travar:** registrar o erro aqui e parar (regra 11).

### E071 — Preparar a rotina que expira e encerra duelos diretos

- **Rastreio:** E02-L542 (estado/02:542)
- **Onda / ordem:** onda 3 · depois de E001–E005 · paralelizável com E068, E073–E075
- **Objetivo de negócio:** Convite não fica parado e prêmio não depende de alguém abrir a tela.
- **Tipo:** migration · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** direct_duels tem 1 convite pending desde 06/08/2026. settle_duel exige auth.uid() de participante; duelsService.ts:356 só encerra ao abrir /duelos. Modelo pronto: weekly_challenges_settle_vencidos (job 69).
- **Escopo — fazer:**
  1. Extrair o núcleo de settle_duel para função interna sem auth.uid().
  2. Criar direct_duels_fechar_vencidos(): encerra active com ends_at vencido e marca como cancelado o pending com mais de 7 dias.
  3. Conceder só a postgres e service_role.
  4. Agendar cron diário na mesma migration.
  5. Teste em scripts/db-tests com pagamento único.
- **Escopo — NÃO fazer:** Não aplicar em produção; não mudar o valor do prêmio.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_duelo_direto_fecha_sozinho.sql`, `scripts/db-tests/duelo-direto-fecha.sql` (novo).
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de mergear
  - [ ] Teste: duelo vencido paga uma vez e a 2ª execução paga 0
  - [ ] Teste: pending de 8 dias muda de status; de 6 dias não muda
  - [ ] Teste: authenticated recebe 42501 na função de lote
  - [ ] CI verde e PR mergeada na `main`; migration ainda não aplicada
  - [ ] Inventário: item segue aberto até E072
- **Evidência a anexar:** Log do teste · **Rollback:** Fechar a PR sem aplicar · **Se travar:** registrar o erro aqui e parar (regra 11).

### E072 — Aplicar a rotina de duelos diretos e fechar o convite parado

- **Rastreio:** OBS-E02M-09 (estado/02:542), E02-L542 (estado/02:542)
- **Onda / ordem:** onda 3 · depois de E071 · paralelizável com E068, E073–E075
- **Objetivo de negócio:** Duelos passam a terminar sozinhos.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Migration de E071. Em 31/12: 1 duelo pending de 06/08/2026, 0 active.
- **Escopo — fazer:**
  1. Aplicar pelo fluxo do repositório.
  2. Rodar a função uma vez e conferir o convite antigo.
  3. Conferir a primeira execução do cron no dia seguinte.
- **Escopo — NÃO fazer:** Não pagar prêmio retroativo a convite nunca aceito.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_duelo_direto_fecha_sozinho.sql`.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] `select count(*) from direct_duels where status='pending' and created_at<now()-interval '7 days'` = 0
  - [ ] cron.job_run_details do novo job: última execução succeeded
  - [ ] economy_grants não ganhou lançamento por causa do convite expirado
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: E02-L542, OBS-E02M-09 → resolvido (E072)
- **Evidência a anexar:** Consultas antes/depois · **Rollback:** cron.unschedule do job e volta do status anotado · **Se travar:** registrar o erro aqui e parar (regra 11).

### E073 — Garantir a gravação do histórico de sessões no login

- **Rastreio:** E02-L799 (estado/02:799)
- **Onda / ordem:** onda 3 · depois de E001–E005 · paralelizável com E069–E072
- **Objetivo de negócio:** Pessoa enxerga os próprios acessos e reconhece um estranho.
- **Tipo:** edge · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** supabase/functions/detect-new-device/index.ts:63-75 insere em session_logs sem await nem EdgeRuntime.waitUntil. Em 31/12 session_logs=0, com 7 sessões em auth.sessions até 27/12. _shared/apiMetrics.ts:39-42 já tem o padrão.
- **Escopo — fazer:**
  1. Colocar await na inserção, dentro de try/catch que não derruba a resposta.
  2. Registrar a falha no Sentry com requestId.
  3. Cobrir com teste: inserção que falha → 200; inserção ok → chamada aguardada.
- **Escopo — NÃO fazer:** Não mudar register_device nem os e-mails de aviso.
- **Arquivos/objetos esperados:** `supabase/functions/detect-new-device/index.ts`, `supabase/functions/detect-new-device/index_test.ts` (novo).
- **Checklist de conclusão:**
  - [ ] `deno test supabase/functions/detect-new-device/` passa
  - [ ] Login pela tela /auth em produção com o usuário E2E: session_logs passa de N para N+1
  - [ ] /security → Sessões mostra a linha do E2E
  - [ ] CI verde, PR mergeada e função publicada (run de deploy-edge-functions)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L799 → resolvido (E073)
- **Evidência a anexar:** Contagem antes/depois e captura · **Rollback:** Reverter a PR e publicar a versão anterior da função · **Se travar:** registrar o erro aqui e parar (regra 11).
