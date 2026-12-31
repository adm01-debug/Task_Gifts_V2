# Onda 1: Parar de prometer o que o sistema não cumpre (E026 a E036)

Objetivo: Erro ou promessa falsa que o colaborador vê, regra de leitura das pesquisas e a porta do Promo 360, que estreia em 05/01/2027. Leia antes as [regras globais](../PLANO_200_ETAPAS.md#4-regras-globais-de-execução).

### E026 — Recusar no editor de trilhas o vídeo que o player não toca

- **Rastreio:** OBS-E09-03 (estado/09:98)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E020, E023, E025, E028
- **Objetivo de negócio:** Aula publicada sempre abre o vídeo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** trailAuthoring.ts:138-145 aceita qualquer endereço http(s). O player usa <video> direto (ModuleViewer.tsx) e a CSP (vercel.json) só libera vídeo de *.supabase.co e YouTube. Produção: 0 de 12 módulos com vídeo de fora.
- **Escopo — fazer:**
  1. Criar função que aceita só YouTube (mesma regra do ModuleViewer) ou https em *.supabase.co.
  2. Mensagem: "Use um link do YouTube ou envie o vídeo para o Task Gifts".
  3. Usar no superRefine do vídeo e mostrar a dica no campo do TrailModuleEditor.
- **Escopo — NÃO fazer:** Não alargar a CSP; não validar módulos já gravados.
- **Arquivos/objetos esperados:** `src/lib/trailAuthoring.ts`, `src/components/trails/TrailModuleEditor.tsx`, `src/test/videoDaTrilha.test.ts` (novo).
- **Checklist de conclusão:**
  - [ ] Teste: vimeo.com e site.com/x.mp4 recusados; youtu.be e storage do Supabase aceitos
  - [ ] Em produção, colar link do Vimeo no editor mostra a mensagem e não salva
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E09-03 → resolvido (E026)
- **Evidência a anexar:** Saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E027 — Parar de anunciar multiplicador de combo que o banco não paga

- **Rastreio:** P17 (pendencias/17-combo-pago-pelo-banco.md:5-15)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E031, E033
- **Objetivo de negócio:** O colaborador só vê o bônus que de fato recebe.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D02
- **Contexto mínimo:** ComboIndicator.tsx:37-40 deriva o multiplicador da contagem de ações; comboService.ts:17-23 vai a 3x; no banco os 47 dias de user_combos têm máximo 1,0.
- **Escopo — fazer:**
  1. Em ComboIndicator, usar max_multiplier_reached do registro do dia como multiplicador exibido.
  2. Esconder a escada de faixas e o "próximo nível" enquanto o valor for 1; manter a contagem de ações do dia.
  3. Tirar de COMBO_TIERS as faixas 2,5x e 3x (o teto do servidor é 2x).
  4. Em ComboHistory.tsx:212 mostrar só as faixas que restarem.
  5. Ajustar os testes de combo.
- **Escopo — NÃO fazer:** Não gravar multiplicador pelo navegador nem mudar o XP pago.
- **Arquivos/objetos esperados:** `src/components/ComboIndicator.tsx`, `src/components/ComboHistory.tsx`, `src/services/comboService.ts`, `src/test/` (testes de combo) ⚠ confirmar.
- **Checklist de conclusão:**
  - [ ] rg "multiplier: (2.5|3.0)" src/services/comboService.ts = 0 linhas
  - [ ] Teste: 5 ações e max_multiplier_reached=1 não renderiza "x2"
  - [ ] Teste: max_multiplier_reached=1.5 renderiza "x1.5"
  - [ ] Em produção, conta de teste com ações no dia não vê "x2" nem "x3" na home
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: P17 → resolvido (E027)
- **Evidência a anexar:** Captura da home antes e depois e saída dos testes · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E028 — Responder o resgate da loja parado desde 20/11

- **Rastreio:** UX-05 (docs/ux/kpis-navegacao.md:150)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E021–E023, E026
- **Objetivo de negócio:** A pessoa recebe resposta do pedido que fez.
- **Tipo:** operação · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D03
- **Contexto mínimo:** shop_purchases tem 1 linha pending de 20/11/2026 (docs/ux/kpis-navegacao.md:150). Recusar devolve moedas.
- **Escopo — fazer:**
  1. Com a resposta do dono, aprovar ou recusar pela tela de administração da loja, com a conta de administrador.
  2. Conferir o aviso à pessoa e, na recusa, o estorno.
- **Escopo — NÃO fazer:** Não alterar a linha por SQL.
- **Arquivos/objetos esperados:** nenhum arquivo: ação pela tela.
- **Checklist de conclusão:**
  - [ ] Estado anterior registrado (definição, política, valor ou contagem)
  - [ ] Aprovação humana registrada (quem e quando) antes de aplicar
  - [ ] `select count(*) from shop_purchases where status='pending' and created_at<'2026-12-01'` = 0
  - [ ] 1 notificação nova para quem pediu, contada por SELECT
  - [ ] Na recusa: 1 linha de estorno em economy_grants
  - [ ] Resultado conferido em produção e registrado com data
  - [ ] Inventário atualizado: UX-05 → resolvido (E028)
- **Evidência a anexar:** Saída das consultas, sem nome de pessoa · **Rollback:** Nova decisão do dono; o histórico não se apaga · **Se travar:** registrar o erro aqui e parar (regra 11).

### E029 — Fechar /bi para gestor enquanto as funções só aceitam admin

- **Rastreio:** OBS-E01-03 (estado/01:203)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E031, E033
- **Objetivo de negócio:** Gestor deixa de ver a empresa zerada por falta de acesso.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D04
- **Contexto mínimo:** App.tsx:316 e lib/routes.ts:157 liberam /bi a gestor; get_executive_metrics, get_monthly_trends e get_department_metrics chamam _require_admin e recusam (42501). BIDashboard já mostra o erro (:44-46), mas o gestor nunca vê número.
- **Escopo — fazer:**
  1. Trocar role="manager" por "admin" na rota /bi.
  2. Trocar minRole para "admin" em routeManifest["/bi"].
  3. Teste: menu e rota de /bi recusam gestor e aceitam admin.
- **Escopo — NÃO fazer:** Não afrouxar _require_admin nem mexer no estado de erro da tela.
- **Arquivos/objetos esperados:** `src/App.tsx`, `src/lib/routes.ts`, `src/test/` (novo teste).
- **Checklist de conclusão:**
  - [ ] rg 'path="/bi"' src/App.tsx mostra role="admin"
  - [ ] Teste novo falha na main antiga e passa na PR
  - [ ] Em produção, conta admin abre /bi com números
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E01-03 → resolvido (E029)
- **Evidência a anexar:** Link da PR e saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E030 — Trocar "Agendar Renovação" por uma ação que o colaborador consegue fazer

- **Rastreio:** OBS-E02-08 (estado/02:68)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com nenhuma
- **Objetivo de negócio:** Colaborador para de receber erro ao tentar renovar certificação.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D05
- **Contexto mínimo:** CertificationsPanel.tsx:140-152 mostra "Agendar Renovação"/"Renovar Agora" a todos; onRenew faz UPDATE em user_certifications, permitido só a admin/gestor. Admin já reemite em TeamCertificationsPanel.tsx:63 e :186.
- **Escopo — fazer:**
  1. Mostrar o botão só para admin ou gestor (useRBAC), com o rótulo "Renovar agora" nos dois estados.
  2. Para os demais, texto "Vence em N dias. Refaça o treinamento ou fale com o RH.".
  3. Teste dos dois papéis.
- **Escopo — NÃO fazer:** Não criar fila de pedidos nem mudar policy.
- **Arquivos/objetos esperados:** `src/components/CertificationsPanel.tsx`, `src/test/` (novo teste).
- **Checklist de conclusão:**
  - [ ] rg "Agendar Renova" src = 0
  - [ ] Teste: papel user não encontra botão de renovar; admin encontra
  - [ ] Bundle publicado sem o texto "Agendar Renovação"
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02-08 → resolvido (E030)
- **Evidência a anexar:** PR e saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E031 — Avisar que a matriz de permissões não muda o acesso e travar a edição

- **Rastreio:** OBS-E01-05 (estado/01:382), OBS-E02M-11 (estado/02:1015)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E021, E022, E027, E029
- **Objetivo de negócio:** Admin deixa de acreditar que restringiu um papel.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D06
- **Contexto mínimo:** Nenhuma rota usa requiredPermission; nenhuma policy ou função consulta role_permissions além da que grava (produção: 85 vínculos, 44 permissões). O acesso real é o papel admin/gestor/colaborador.
- **Escopo — fazer:**
  1. Alerta fixo no topo de /admin/permissions e da aba RBAC: "Hoje o acesso é definido só pelo papel. Marcar permissões aqui ainda não libera nem bloqueia telas.".
  2. Extrair o alerta para um componente único usado nos dois lugares.
  3. Teste que o alerta aparece nas duas telas.
  4. Deixar os interruptores só leitura (PermissionsAdmin, RolesTab.tsx:112) e apontar para a troca de papel do usuário.
- **Escopo — NÃO fazer:** Não apagar permissões nem ligar guardas novas antes de D06.
- **Arquivos/objetos esperados:** `src/pages/PermissionsAdmin.tsx`, `src/components/rbac/RBACDashboard.tsx`, `src/components/admin/AvisoPermissoes.tsx` (novo), `src/components/rbac/RolesTab.tsx`, `src/components/admin/RolePermissionsManager.tsx`.
- **Checklist de conclusão:**
  - [ ] Teste encontra o texto nas 2 telas
  - [ ] rg do texto em src aponta 1 componente
  - [ ] Bundle publicado contém o texto
  - [ ] Teste: interruptor desabilitado e nenhuma chamada a rbac_set_role_permissions ao clicar
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E01-05, OBS-E02M-11 → resolvido (E031)
- **Evidência a anexar:** PR e saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E032 — Remover da home os indicadores de área que não têm número

- **Rastreio:** E02-L72 (estado/02:72)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E034
- **Objetivo de negócio:** Ranking por departamento mostra só o que o sistema mede.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D07
- **Contexto mínimo:** DepartmentRankings.tsx:28-59 define 20 indicadores; :286-292 mostra ícone e rótulo sem valor; :184 zera metrics; get_department_rankings só devolve XP.
- **Escopo — fazer:**
  1. Remover departmentMetrics, getDepartmentKey, RankingMetric e a faixa "Department Metrics Preview".
  2. Remover o campo metrics de RankingUser.
  3. Acrescentar ao teste existente: com "Comercial" escolhido não aparece "Valor em vendas".
- **Escopo — NÃO fazer:** Não mexer na consulta do ranking nem no layout tratado no PLANO-150 E020.
- **Arquivos/objetos esperados:** `src/components/DepartmentRankings.tsx`, `src/test/rankingDepartamentalPorPeriodo.test.tsx`.
- **Checklist de conclusão:**
  - [ ] rg "departmentMetrics|Valor em vendas" src/components = 0
  - [ ] rankingDepartamentalPorPeriodo passa com o caso novo
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E02-L72 → resolvido (E032)
- **Evidência a anexar:** PR e saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E033 — Alinhar o subtítulo do quiz diário ao que ele paga de verdade

- **Rastreio:** OBS-E02M-21 (estado/02:506)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E021, E022, E027, E029
- **Objetivo de negócio:** Acaba a promessa de XP que ninguém recebe.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D08
- **Contexto mínimo:** src/pages/DailyQuiz.tsx:128 diz "Aprenda jogando e ganhe XP" e useSEO.ts:46 promete "XP e moedas". Em produção, quiz_registrar_score e quiz_registrar_resposta não creditam XP e economy_grants não tem nenhum lançamento de quiz.
- **Escopo — fazer:**
  1. Trocar o subtítulo por "Aprenda jogando e suba no ranking do dia".
  2. Buscar "ganhe XP" nos textos de quiz (SEO incluído) e aplicar a mesma regra.
  3. Se o dono escolher pagar XP (D08 B), não executar esta etapa e abrir a de crédito no servidor.
- **Escopo — NÃO fazer:** Não criar crédito de XP aqui.
- **Arquivos/objetos esperados:** `src/pages/DailyQuiz.tsx`, `src/hooks/useSEO.ts`.
- **Checklist de conclusão:**
  - [ ] `rg -n "ganhe XP" src/pages/DailyQuiz.tsx src/hooks/useSEO.ts` retorna 0 linhas
  - [ ] Em produção, /quiz mostra "suba no ranking do dia"
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: OBS-E02M-21 → resolvido (E033)
- **Evidência a anexar:** Saída do rg e captura · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E034 — Retirar o seletor de idioma até o app inteiro ser traduzido

- **Rastreio:** E03-L133 (estado/03:133), OBS-E03-53 (estado/03:417), OBS-F190-165 (planos/PLANO-190-ETAPAS-FRONTEND.md:6254)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com E032
- **Objetivo de negócio:** Ninguém escolhe um idioma que o sistema não entrega.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D09
- **Contexto mínimo:** SidebarFooter.tsx:49 oferece 3 idiomas; a tradução só chega a AppSidebar, MobileDrawer, MobileBottomNav e AuthFormContent. Vale a opção A de D09.
- **Escopo — fazer:**
  1. Remover LanguageSelector de SidebarFooter.
  2. Fazer useI18n iniciar em pt-BR, ignorando valor salvo.
  3. Manter translations.ts e a camada useTraducaoSegura.
  4. Ajustar i18nMenu165 e rodapeSegurancaPorPapel69.
- **Escopo — NÃO fazer:** Não apagar o catálogo de traduções; não traduzir telas nesta etapa.
- **Arquivos/objetos esperados:** `src/components/sidebar/SidebarFooter.tsx`, `src/hooks/useI18n.ts`, `src/test/i18nMenu165.test.tsx`, `src/test/rodapeSegurancaPorPapel69.test.tsx`.
- **Checklist de conclusão:**
  - [ ] `rg -n "LanguageSelector" src/components/sidebar` vazio
  - [ ] Teste vitest: com en-US salvo no localStorage, o menu aparece em português
  - [ ] Em produção, o rodapé do menu não mostra "Selecionar idioma" e document.documentElement.lang = pt-BR
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E03-L133, OBS-E03-53, OBS-F190-165 → resolvido (E034)
- **Evidência a anexar:** Captura do rodapé do menu · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E035 — Avisar o que as chaves de API e os webhooks ainda não fazem

- **Rastreio:** E06-L45 (estado/06:45), OBS-E06-02 (estado/06:200)
- **Onda / ordem:** onda 1 · depois de E001–E005 · paralelizável com nenhuma
- **Objetivo de negócio:** Admin deixa de entregar a um parceiro uma chave que não funciona; admin não assina "tarefa concluída" achando que vai receber.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D10
- **Contexto mínimo:** /admin/api-keys (App.tsx:340) emite chave em external_api_keys por apiKeysService.ts. Nenhuma função em supabase/functions lê essa tabela nem chama validate_api_key; a função external-api foi removida na PR #54. Tabela com 0 linhas em 31/12. WebhookSubscriptionNew.tsx:20-28 oferece 7 eventos reais e o test.ping. Só webhook-ping chama webhook-dispatcher; nenhuma função do banco o cita (consulta em 31/12: 0).
- **Escopo — fazer:**
  1. Pôr no topo de ApiKeysAdmin.tsx um Alert: "Nenhum sistema aceita estas chaves ainda. Criar uma chave não libera acesso.".
  2. Desabilitar o botão de criar chave enquanto o aviso existir, mantendo a leitura.
  3. Teste do componente: aviso visível e botão desabilitado.
  4. Marcar os 7 eventos reais como "Ainda não enviado" e deixá-los fora da seleção.
  5. Manter test.ping como único selecionável e explicar em uma linha no cartão Eventos.
  6. Mostrar o mesmo aviso em WebhooksAdmin.tsx para assinatura que só tenha evento não enviado.
  7. Teste cobrindo a seleção.
- **Escopo — NÃO fazer:** Não apagar a tabela nem recriar external-api; não mexer na porta indicadores-360, que tem chave e tela próprias; não criar gatilho nem ligar envio real nesta etapa; não apagar webhook-dispatcher.
- **Arquivos/objetos esperados:** `src/pages/ApiKeysAdmin.tsx`, `src/components/admin/CreateApiKeyDialog.tsx`, `src/test/` (teste novo), `src/pages/WebhookSubscriptionNew.tsx`, `src/pages/WebhooksAdmin.tsx`.
- **Checklist de conclusão:**
  - [ ] rg -c "external_api_keys" supabase/functions devolve 0 (premissa segue válida)
  - [ ] Teste novo falha sem o aviso e passa com ele
  - [ ] Em produção, /admin/api-keys mostra o aviso e o botão desabilitado para admin
  - [ ] Teste novo: clicar em task.completed não altera a lista de eventos
  - [ ] Em produção, /admin/webhooks/new mostra "Ainda não enviado" nos 7 eventos
  - [ ] Teste do test.ping continua criando assinatura
  - [ ] CI verde, PR mergeada na `main` e deploy da Vercel READY (id)
  - [ ] Comportamento conferido em produção
  - [ ] Inventário atualizado: E06-L45, OBS-E06-02 → resolvido (E035)
- **Evidência a anexar:** Captura da tela em produção e saída do teste · **Rollback:** Reverter a PR · **Se travar:** registrar o erro aqui e parar (regra 11).

### E036 — Verificar em produção a onda 1

- **Rastreio:** todos os IDs fechados na onda 1 (43, ver matriz)
- **Onda / ordem:** onda 1 · depois de todas as etapas da onda · paralelizável com nenhuma
- **Objetivo de negócio:** Parar de prometer o que o sistema não cumpre, com prova.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Evidências nas etapas da onda. Comparar com docs/plano-execucao-2026-12-25/retrato-inicial.md.
- **Escopo — fazer:**
  1. Repetir em produção os itens de checklist que falam de produção nas etapas da onda.
  2. Anotar o que ficou ⛔ e por qual decisão.
- **Escopo — NÃO fazer:** Não corrigir o que reprovar: reabrir a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`.
- **Checklist de conclusão:**
  - [ ] Etapas E006 a E035: cada uma ✅ ou ⛔ com a decisão que falta
  - [ ] Uma evidência de produção por etapa que mudou comportamento
  - [ ] `select count(*) from cron.job_run_details where status='failed' and start_time>now()-interval '24 hours'` não maior que no retrato inicial
  - [ ] Resultado registrado no plano e decisão de fluxo (seguir ou reabrir a etapa)
- **Evidência a anexar:** Tabela etapa × evidência · **Rollback:** não se aplica: só leitura · **Se travar:** registrar o erro aqui e parar (regra 11).
