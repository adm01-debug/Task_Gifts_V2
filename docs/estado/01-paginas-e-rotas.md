# Dimensão 1 — Páginas e Rotas

> ### ⚠️ STATUS ATUAL (2026-12-11) — leia antes da tabela abaixo
> A linha "Auth" abaixo e a nota da seção "achados" dizem que o gate de IP whitelist está sempre
> liberado porque `VITE_DEPLOYED_EDGE_FUNCTIONS` estava vazia. **Isso foi corrigido em 2026-12-09**
> (`docs/pendencias/06-secret-edge-allowlist-ausente.md`, CONCLUÍDO) e **verificado ao vivo hoje**
> no bundle publicado: `verify-ip` está no allowlist compilado em produção. O gate de IP funciona
> normalmente — não é mais um achado aberto.

> Documento de detalhe da auditoria de estado — 82 páginas, 83 rotas.
> Evidência em `arquivo:linha`. Correções da Fase D estão em `ESTADO_ATUAL.md` e em `04-dados-e-runtime.md`.
> Runtime de build/teste = `NAO_VERIFICADO` (node_modules ausente no ambiente da auditoria).

---

> **Revalidado em 2026-12-08.** As linhas marcadas "revalidado em 2026-12-08" foram conferidas
> contra o código da `main` (`eb05463a`): os componentes que esta auditoria dava como "importados e
> não renderizados" estão ligados, e o que ela dava como hardcode saiu do arquivo. O restante da
> tabela continua sendo o retrato de quando a auditoria rodou e pode estar defasado.
>
> **Segunda revalidação, 2026-12-08.** Nesta rodada foram ligados na UI os três botões que
> ainda estavam sem handler (`BIDashboard` exportar, `Leagues` analisar divisões, `AtRiskAlert`
> ver detalhes) e corrigidas as afirmações falsas sobre `Feedback`, `acknowledge_security_digest`
> e `AchievementGrid`. Linhas com ~~riscado~~ foram verificadas como já resolvidas no código.

---

## Lote A — 41 páginas

# Auditoria de Estado — Lote pages-A (41 páginas, 10.343 linhas)

Método: leitura integral dos 41 arquivos + `src/App.tsx` (rotas) + rastreio da camada
`hooks/ → services/ → supabase.from|rpc`. Nada herdado de documentação.

Rotas: **todas as 41 páginas estão registradas em `src/App.tsx`** (linhas 218–300). Nenhuma órfã por rota.

| Página | Rota | Classificação | Evidência (arquivo:linha) | Tabelas/RPC consumidos | O que falta |
|---|---|---|---|---|---|
| Achievements | `/conquistas` (App.tsx:237) | ✅ IMPLEMENTADO_TOTAL | Achievements.tsx:66-67 hooks; :218 `AchievementGrid`; achievementsService.ts:`from("achievements")`,`from("user_achievements")` | `achievements`, `user_achievements`, `profiles`, `kudos`, `trail_enrollments`, `notifications` | Nada crítico. `Operador Nível {Math.floor(progressPercent/10)}` (Achievements.tsx:128) é rótulo cosmético derivado, não o nível real do usuário |
| ActionPlans | `/planos-acao` (App.tsx:271) | ✅ IMPLEMENTADO_TOTAL | ActionPlans.tsx:46-49 queries+mutations; :129 `updatePlan.mutate`; :154 `updateItem.mutate` | `action_plans`, `action_plan_items` (actionPlansService.ts) | — |
| AdminPanel | `/admin` (App.tsx:265) | ✅ IMPLEMENTADO_TOTAL | AdminPanel.tsx:89 stats reais; :163-184 23 `TabsContent` com componentes reais | `profiles`, `departments`, `rewards`, `quiz_questions`, `learning_trails` (via hooks) | Conteúdo de cada aba está fora deste lote (componentes `admin/*` NAO_VERIFICADO) |
| AdminTelemetria | `/admin/telemetria` (App.tsx:281) | ✅ IMPLEMENTADO_TOTAL | AdminTelemetria.tsx:146 `from("query_telemetry")`; :170 delete; :70 CSV real; :96 PDF real (jsPDF) | `query_telemetry` (existe em `integrations/supabase/types.ts`) | Cast `as any` em :146/:171 é desnecessário (tabela tipada) |
| Announcements | `/announcements` (App.tsx:277) | ✅ IMPLEMENTADO_TOTAL | Announcements.tsx:18 delega a `AnnouncementsBoard`; AnnouncementsBoard.tsx `from("announcements")` | `announcements`, `announcement_reads`, `announcement_reactions` | Página é só casca (41 linhas); lógica no componente |
| ApiKeysAdmin | `/admin/api-keys` (App.tsx:280) | ✅ IMPLEMENTADO_TOTAL | ApiKeysAdmin.tsx:48 `listApiKeys`; :58 rotate; :69 toggle; :79 delete | RPC `list_external_api_keys`, `create_external_api_key`, `rotate_external_api_secret`, `set_external_api_key_active`, `delete_external_api_key` | — |
| Attendance | `/ponto` (App.tsx:234) | ✅ IMPLEMENTADO | Attendance.tsx:24-29 hooks reais; :94-95 check-in/out mutations OK; cores dos 4 KPIs agora são classes literais (`text-success`, `text-primary`, `text-warning`, `text-xp`) — antes `text-${stat.color}` não era gerada pelo Tailwind e os números saíam sem cor | `attendance_records`, `attendance_streaks`, `attendance_settings` | — |
| AuctionsAdmin | `/leilao/admin` (App.tsx:245) | ✅ IMPLEMENTADO_TOTAL | AuctionsAdmin.tsx:15 `useAdminAuctions`; :76 `AuctionAdminForm`; :89 `AuctionAuditTrail` | `auctions`, `auction_bids`, `auction_admin_events`; RPC `create_auction_draft`, `publish_auction`, `close_auction`, `cancel_auction` | — |
| AuctionsPage | `/leilao` (App.tsx:244) | ✅ IMPLEMENTADO_TOTAL | AuctionsPage.tsx:14-15 hooks; :73 `BidDialog` | `auctions`, `auction_bids`; RPC `place_auction_bid`, `get_auction_summary` | "Volte em breve" (:55) é empty-state legítimo, não stub |
| AuditLogs | `/audit` (App.tsx:230) | ✅ IMPLEMENTADO_TOTAL | AuditLogs.tsx:19-20 hooks; :22 filtro real; :91 `AuditTable` | `audit_logs`, `profiles` | — |
| Auth | `/auth` (App.tsx:219) | ✅ IMPLEMENTADO_TOTAL | Auth.tsx:51 curto-circuita só quando `isFunctionDeployed("verify-ip")` é falso; `verify-ip` **está na allowlist de produção** (16 funções no bundle publicado) | `profiles`; supabase.auth; RPC de lockout; edge `verify-ip` | Login/2FA/lockout em :173,:183,:214. Gate de IP ativo (revalidado 2026-12-13) |
| BIDashboard | `/bi` (App.tsx:266) | ✅ IMPLEMENTADO_TOTAL | BIDashboard.tsx:108-124 `selectedPeriod` recorta a evolução mensal (`slice(-periodoSelecionado.meses)`) e o rótulo desce para `BIOverviewTab` via `periodoLabel`; `radarData` só usa medidas da fonte: pontualidade e score em 0–100 e quests/XP por colaborador normalizados pelo maior departamento (legenda diz "relativo"); `Exportar` monta KPIs, departamentos, tendências e OKRs em CSV | RPC `get_executive_metrics`, `get_monthly_trends`, `get_department_metrics`; `attendance_records`, `trail_enrollments`, `custom_quests`, `module_progress`, `departments` | `get_monthly_trends` devolve 6 meses fixos e `adoption` = 100 por construção (`month_users/month_users*100 + i*5`) — filtro acima de 6 meses e adoção real exigem migration |
| BingoPage | `/bingo` (App.tsx:251) | ✅ IMPLEMENTADO_TOTAL | BingoPage.tsx:58-67 hooks; :97 `syncMutation.mutateAsync`; :118 auto-sync | RPC `get_or_create_bingo_card`, `sync_bingo_card`; `bingo_marks` | — |
| BoardTrailAdminPage | `/tabuleiro/admin` (App.tsx:258) | ✅ IMPLEMENTADO_TOTAL | BoardTrailAdminPage.tsx:151 `saveMutation.mutateAsync`; :177 delete; :89 validação; :90 simulação econômica | RPC `save_board_trail`, `delete_board_trail`, `list_stuck_board_players`, `unblock_board_players`; `board_trails`, `quiz_questions` | — |
| BoardTrailPage | `/tabuleiro` (App.tsx:254) | ✅ IMPLEMENTADO_TOTAL | BoardTrailPage.tsx:61 `advance.mutateAsync(dedupeKey)`; :59 chave de idempotência | RPC `advance_board_trail`, `get_board_trail_leaderboard`, `resolve_board_challenge`; `board_player_states`, `board_trails` | — |
| BossBattlePage | `/chefao` (App.tsx:262) | ✅ IMPLEMENTADO_TOTAL | BossBattlePage.tsx:65-70 hooks/mutations; :199 publish; :209 expire; :217 settle | RPC `settle_boss_battle`, `deal_boss_damage`, `get_boss_battle_leaderboard`; `boss_battles`, `boss_battle_damage` | — |
| BurnRate | `/admin/burn-rate` (App.tsx:288) | ✅ IMPLEMENTADO_TOTAL | BurnRate.tsx:30 `rpc("get_burn_rate")`; :48 `rpc("acknowledge_security_alert")`; :73 `from("security_alerts")`; :92 export CSV real | RPC `get_burn_rate`, `acknowledge_security_alert`; `security_alerts` | — |
| CampaignHistory | `/campanhas/historico` (App.tsx:297) | ✅ IMPLEMENTADO_TOTAL | CampaignHistory.tsx:64-71 query com join real | `campaign_participants`, `sales_campaigns` | — |
| CampaignTeamRanking | `/campanhas/:id/ranking-equipes` (App.tsx:300) | ✅ IMPLEMENTADO_TOTAL | CampaignTeamRanking.tsx:62-70 hooks; :107 ranking derivado de dados reais; :123 `previewTeamShares` | `campaign_teams`, `campaign_team_members`, `campaign_participants`, `campaign_result_rows`; RPC `admin_profile_directory` | Rateio exibido é **projeção** — está rotulado como tal (:348) |
| CampaignTeamsDashboard | `/campanhas/equipes` (App.tsx:298) | ✅ IMPLEMENTADO_TOTAL | CampaignTeamsDashboard.tsx:76-86 `useCampaignTeamsDashboard`; filtros ligados (:124,:138) | `campaign_teams`, `campaign_team_members`, `campaign_team_split_batches`, `sales_campaigns` | — |
| CardAlbumPage | `/album` (App.tsx:249) | ✅ IMPLEMENTADO_TOTAL | CardAlbumPage.tsx:25-30 hooks; :41 `claimReward.mutateAsync` | RPC `claim_card_set_reward`, `get_card_set_rewards`, `open_card_pack`, `propose_card_trade`, `respond_card_trade`; `card_definitions`, `user_cards`, `card_packs`, `card_trades` | — |
| CertificateVerify | `/verificar`, `/verificar/:code` (App.tsx:223-224, público) | ✅ IMPLEMENTADO_TOTAL | CertificateVerify.tsx:41 `certificationsService.verifyCertificate`; certificationsService.ts:357 `rpc('verify_certificate')` | RPC `verify_certificate`; `certifications`, `user_certifications` | — |
| Checkins | `/checkins` (App.tsx:273) | ✅ IMPLEMENTADO_TOTAL | Checkins.tsx:38 `useCheckins` (create/complete/addActionItem/toggle); :57 create; :64 complete | `checkins`, `checkin_templates`, `profiles` | `navigate` importado e nunca usado (:18/:36) — lixo |
| ClimateDiagnostics | `/engajamento/diagnostico` (App.tsx:269) | ✅ IMPLEMENTADO_TOTAL | ClimateDiagnostics.tsx:108-123 7 hooks de RPC; :78 gera plano de ação e navega | RPC `get_engagement_overview`, `get_engagement_pillar_scores`, `get_engagement_factor_scores`, `get_engagement_nps`, `get_engagement_nps_history`, `get_engagement_pillar_benchmark`, `get_engagement_pillar_correlations` | — |
| ContinuousEngagement | `/engajamento` (App.tsx:268) | ✅ IMPLEMENTADO_TOTAL | ContinuousEngagement.tsx:32 `useActiveEngagementCycle`; :42 `ContinuousSurveyWidget` | RPC `get_active_engagement_cycle`, `assign_engagement_questions`, `submit_engagement_answer`, `get_engagement_cycle_progress` | `HIGHLIGHTS` (:12-28) é copy estática de marketing ("10 pilares e 28 fatores") — decorativo, não dado |
| DailyQuiz | `/quiz` (App.tsx:263) | ✅ IMPLEMENTADO_TOTAL | perguntas e score reais (`get_quiz_play_set`, `grade_quiz_answer`); "✓ Concluído hoje" agora vem de `useUserTodayScores` (`quiz_scores`) e resiste ao reload (`DailyQuiz.tsx:70-73`, `:201`, `:257`) — revalidado em 2026-12-11 | RPC `get_quiz_play_set`, `grade_quiz_answer`, `quiz_fifty_fifty`, `get_quiz_lifeline`; `quiz_questions`, `quiz_options`, `quiz_scores` | `Math.random()` em `:60` é shuffle legítimo |
| DailyWagerPage | `/pergunta-do-dia` (App.tsx:255) | ✅ IMPLEMENTADO_TOTAL | DailyWagerPage.tsx:39-41 hooks; :68 `submitMutation.mutateAsync`; apuração server-side (:256) | RPC `get_daily_wager`, `submit_daily_wager`, `get_wager_leaderboard`; `wager_entries` | — |
| DepartmentWarPage | `/guerra-departamentos` (App.tsx:261) | ✅ IMPLEMENTADO_TOTAL | DepartmentWarPage.tsx:66-84 hooks; :93 settle; :105 sync headcount; :119 status | RPC `settle_department_war`, `sync_department_war_headcount`, `get_department_war_standings`, `get_department_war_feed`; `department_wars`, `department_war_metrics`, `department_war_contributions` | — |
| Duels | `/duelos` (App.tsx:241) | ✅ IMPLEMENTADO_TOTAL | Duels.tsx:30-33 hooks; :43 undo real com `from("direct_duels").update` | `direct_duels`, `profiles` | `navigate` importado e não usado (:23) |
| EngagementReports | `/reports` (App.tsx:263) | ✅ IMPLEMENTADO | `EngagementReports.tsx` exporta de verdade via `exportReport` (`:36-90`) em CSV/Excel/PDF; sem deltas fixos. `engagementReportsService` usa duração real do módulo em `totalTrainingHours` e nas horas por dia da semana, `rating: null` (não há nota de quest no banco), `abandoned` sem multiplicar por 0,3 e sem piso artificial de 10 no score | `attendance_records`, `trail_enrollments`, `module_progress`, `trail_modules`, `custom_quests`, `quest_assignments`, `departments`, `profiles`, `team_members`, `user_certifications` | `trail_quests` não existe — não há como derivar nota por quest |
| ErrorBudget | `/admin/error-budget` (App.tsx:287) | ✅ IMPLEMENTADO_TOTAL | ErrorBudget.tsx:129 `rpc("get_error_budget_30d")`; :148 export CSV real | RPC `get_error_budget_30d` | — |
| ExecutiveDashboard | `/executivo` (App.tsx:235) | 🟨 IMPLEMENTADO_PARCIAL | ExecutiveDashboard.tsx:35-45 `calculateFinancialMetrics` devolve `null` para ROI, custo por contratação e turnover evitado (antes era fórmula fixa exibida como R$ medido) e o card mostra "Não disponível"; :140 turnover usa "Sem dados históricos" sem ano anterior; :47-51 eNPS/turnover/absenteísmo = `null` sem fonte; skeleton do gráfico com alturas determinísticas | RPC `get_executive_metrics`, `get_monthly_trends`, `get_department_metrics` | Falta fonte real de eNPS, turnover, absenteísmo e custos (Promo Finance / DP) para sair de PARCIAL |
| ExecutiveMonthlyReport | `/admin/executive-report` (App.tsx:292) | ✅ IMPLEMENTADO_TOTAL | EMR.tsx:82 `from("executive_monthly_reports")`; :113 salva comentário; :173 `rpc("generate_executive_monthly_report")`; :280 cria postmortem; :184 CSV real | `executive_monthly_reports`, `postmortems`; RPC `generate_executive_monthly_report` | — |
| Feedback | `/feedback` (App.tsx:276) | ✅ IMPLEMENTADO_TOTAL | `Responder` abre o diálogo de resposta (`openRespond` `:41`, botão `:146`, diálogo `:164`); a tela mostra `req.to_user?.display_name` (`:140`) e não UUID — revalidado em 2026-12-11 | `feedback_cycles`, `feedback_requests`, `feedback_responses` | — |
| ForgotPassword | `/forgot-password` (App.tsx:220) | ✅ IMPLEMENTADO_TOTAL | ForgotPassword.tsx:39 `rpc("request_password_reset_by_email")` — fluxo único, provado ponta a ponta em 2026-11-25: pedido público → aprovação de gestor/admin (`PasswordResetApprovalPanel.tsx`) → link `?token=` → `ResetPassword.tsx` `rpc("reset_password_with_token")` grava a senha em `auth.users` | `password_reset_requests`; RPCs `request_password_reset_by_email`, `approve_password_reset`, `reject_password_reset`, `reset_password_with_token` | — |
| Goals | `/goals` (App.tsx:267) | ✅ IMPLEMENTADO_TOTAL | Goals.tsx:28 `useGoals` (create/update/createKeyResult/delete); :37 create; :72 key result | `goals`, `key_results`, `goal_updates` | `navigate` e imports `Filter/List/Search/Sparkles/TrendingUp` não usados (:2,:26) |
| IncidentMetrics | `/admin/incident-metrics` (App.tsx:290) | ✅ IMPLEMENTADO_TOTAL | IncidentMetrics.tsx:74 `rpc("get_incident_metrics")`; :306 `from("sla_targets")`; :325/:349/:362 update/delete/insert; :127 CSV real | RPC `get_incident_metrics`; `sla_targets` | — |
| Index | `/` (App.tsx:218) | ✅ IMPLEMENTADO_TOTAL | Index.tsx:183 `StatsGrid`; :199/:207 colunas do dashboard; :65-69 side-effects | Indireto via widgets (fora do lote) | Página é orquestradora; conteúdo dos widgets NAO_VERIFICADO |
| Leagues | `/leagues` (App.tsx:274) | ✅ IMPLEMENTADO | `LeagueCard` com a divisão e o `xp_bonus_percent` reais; `Analyze All Divisions` abre diálogo com sua posição, placar e todas as divisões; card lateral virou "Sua divisão" (nome, bônus de XP e vagas de promoção de `leagues`) e os três perks saem de `perksDaDivisao` (`src/lib/ligaPerks.ts`): bônus real, vagas reais e `min_xp_weekly` da divisão de cima | `leagues`, `user_leagues`, `league_history`, `profiles` | Perks eram copy fixa ("até 20%", "descontos na Loja", "+10% yield", "GRÁTIS"); corrigido em 2026-12-11 — desconto da Loja vem de `promo_codes`, não da liga, e não existe insígnia de divisão no banco |
| LearningTrails | `/trails` (App.tsx:232) | ✅ IMPLEMENTADO_TOTAL | LearningTrails.tsx:38-43 hooks; :77 `enrollMutation.mutateAsync`; :54 pré-requisitos reais | `learning_trails`, `trail_enrollments`, `trail_modules`, `trail_prerequisites`, `module_progress`, `certifications` | :260 `Progress value={(completedCount / trails.length) * 100}` → `NaN` quando `trails.length === 0` |
| LightningQuizPage | `/relampago` (App.tsx:250) | ✅ IMPLEMENTADO_TOTAL | LightningQuizPage.tsx:121 start; :153 answer; :77 finish; :103-115 cronômetro server-authoritative | RPC `start_lightning_round`, `answer_lightning_question`, `finish_lightning_round`; `lightning_quiz_sessions` | — |

**Contagem:** ✅ 39 · 🟨 2 · 🟦 0 · ⬛ 0

---

## Achados graves

### 1. ~~Gate de IP whitelist do login está desativado por configuração~~ — **RESOLVIDO (revalidado 2026-12-13)**
`Auth.tsx` só curto-circuita quando `isFunctionDeployed("verify-ip")` é falso, e produção **serve `verify-ip` na allowlist** (16 nomes no bundle publicado, `assets/requestId-C3h2W5R-.js`). `.env` não é rastreado; `.env.example:31` lista as 16 funções e o CI (`scripts/ci/check-supabase-env.mjs:29-38`) falha o build se a lista estiver vazia. O gate de IP roda em produção. Detalhe do `verify-ip` em `05-edge-functions.md`.

### 2. ~~Botão "Exportar" que finge sucesso sem exportar nada~~ — **RESOLVIDO (revalidado 2026-12-13)**
`EngagementReports.tsx:115` chama `exportReport(...)` (importado de `@/lib/exportReports:22`) antes do `toast.success` (`:125`). O arquivo é gerado de verdade com as seções do relatório. Mesmo caminho em `BIDashboard.tsx:60` e `ManagerDashboard.tsx:135`.

### 3. ~~Dados fictícios apresentados como métricas reais~~ — **RESOLVIDO (revalidado 2026-12-13)**
- `BIDashboard.tsx`: os `trend={12/18/25/8}` hardcoded **não existem mais** (`grep "trend={"` ⇒ 0 resultados) e o radar de departamentos inventado (`produtividade`, `inovacao`, `colaboracao` por fórmula) também saiu (`grep` ⇒ 0).
- `EngagementReports.tsx`: os `change="+18%"`/`"+12%"` fixos **não existem mais** (`grep "change="` ⇒ 0).
- `engagementReportsService.ts`: `rating` agora é `null` quando não há avaliação real (`:348`), `avgTime` vem do tempo medido em `module_progress` (`:336-343`) e `totalTrainingHours` é `minutosTotais / 60` (`:410`), não mais `completions * 0.25`.

### 4. ~~Métricas financeiras C-Level derivadas de fórmula inventada~~ — **RESOLVIDO (revalidado 2026-12-13)**
`ExecutiveDashboard.tsx:42,47` agora inicializam `turnoverCostSaved` e `turnover` como `null` (não mais fórmula), e `:129,139` renderizam "—"/"Sem dados históricos" (`previousYear !== null ? ... : "Sem dados históricos"`) em vez de `"Ano anterior: null%"`. Nenhum valor em R$ ou ROI é inventado na página; o que não tem fonte aparece como ausência de dado.

### 5. Botões sem handler (fio quebrado UI→lógica)
- `src/pages/Feedback.tsx:82` — ~~`<Button size="sm">Responder</Button>` sem `onClick`~~. **Resgatado em 2026-12-08**: `:146-147` abre o diálogo de resposta e `:140` resolve o nome do destinatário.
- `src/pages/Leagues.tsx:181-187` — ~~`<motion.button ...>Analyze All Divisions</motion.button>` sem `onClick`~~. **Resgatado em 2026-12-08**: o botão abre um diálogo com `myLeague` (posição e XP da semana), `leaderboard` (top 10) e a tabela de todas as divisões.
- `src/pages/BIDashboard.tsx:115` — ~~`<Button variant="outline" size="sm"><Download/>Exportar</Button>` sem `onClick`~~. **Resgatado em 2026-12-08**: exporta CSV com KPIs, evolução mensal, departamentos e OKRs via `exportReport`.

### 6. Card "Premium Status" e "Divisional Perks" hardcoded (resolvido em 2026-12-11)
`src/pages/Leagues.tsx` prometia "até 20% mais XP em todas as atividades", "descontos em itens raros na Loja", "Daily XP Yield +10%" e "Tournament Fee GRÁTIS". Agora o card lateral mostra o nome da divisão, `xp_bonus_percent` e `promotion_slots` reais, e os três perks vêm de `perksDaDivisao(ligaAtual, ligas)` (`src/lib/ligaPerks.ts`): bônus da divisão, vagas de promoção e `min_xp_weekly` da divisão seguinte, com "—" quando o usuário não tem divisão. Coberto por `src/test/perksDasLigas.test.ts`.

### 7. Fluxo de recuperação de senha — único (resolvido em 2026-11-25)
- `src/pages/ForgotPassword.tsx` chama `rpc("request_password_reset_by_email")`: o pedido entra em `password_reset_requests` e aguarda aprovação de gestor/admin; a resposta é sempre a mesma, sem revelar se o e-mail tem conta.
- `src/components/admin/PasswordResetApprovalPanel.tsx` aprova/rejeita e exibe o link `?token=` (válido 1h) para entregar ao colaborador.
- `src/pages/ResetPassword.tsx` aceita `?token=` e chama `rpc("reset_password_with_token")`, que grava a senha em `auth.users` e conclui o pedido.
- O caminho por e-mail (`supabase.auth.resetPasswordForEmail`) e a aba interna `forgot-password` de `/auth` foram removidos — eram o artefato do fluxo antigo, sem entrega.

### 8. Trava diária do Quiz (resolvido)
~~`src/pages/DailyQuiz.tsx:71,102,116` — `completedToday` é `useState` local.~~ Hoje `completedToday` deriva de `useUserTodayScores()` (`quiz_scores` do dia): o selo "✓ Concluído hoje" sobrevive ao reload e o resultado é gravado por `useSaveQuizScore`.

### 9. ~~Classes Tailwind dinâmicas que nunca são geradas~~ — **RESOLVIDO (revalidado 2026-12-13)**
`grep 'text-${' src` não retorna nada. `Attendance.tsx:126-134` usa classes literais e os 4 KPIs saem com a cor pretendida (a tabela do topo já registra a correção).

### 10. Divisão por zero visível — **CORRIGIDO (verificado no código atual)**
`src/pages/LearningTrails.tsx:270` já tem a guarda: `value={trails.length > 0 ? (completedCount / trails.length) * 100 : 0}`. O usuário sem trilha recebe `0` em vez de `NaN`; o rótulo `{completedCount}/{trails.length}` segue mostrando `0/0`, que é informação correta (zero de zero). O achado estava desatualizado e não precisa de PR própria.

---

## Não verificado
- Conteúdo dos componentes referenciados pelas páginas (`components/admin/*`, `components/dashboard/*`, `components/bi/*`, `components/board/*`, `components/boss/*`, `components/cards/*`, `components/engagement/*` etc.) — fora do escopo deste lote.
- Existência real das tabelas/RPCs no banco em produção: verificado apenas que estão referenciadas no código e (amostragem) presentes em `src/integrations/supabase/types.ts`.

---

## Lote B — 41 páginas + mapa de rotas

# Auditoria de estado — LOTE B (41 páginas) + MAPA DE ROTAS GLOBAL

Repo: `/home/user/task-gifts-v2` · Data: 2026-08-16 · Método: leitura direta de arquivos + verificação
das RPCs contra o banco real (MCP `supabase_db_list_functions`, schema `public`) e contra
`supabase/migrations/` (262 arquivos). Nada foi herdado de README/INVENTARIO.

Arquivos de roteamento existentes no projeto: **apenas `src/App.tsx`**
(`grep -rl "createBrowserRouter|<Routes>|<Route "` retorna só `src/App.tsx`). `src/main.tsx` não
declara rotas — só monta `<App/>` e inicializa Sentry (`src/main.tsx:62-66`).

---

## Mapa de rotas

> ### ~~Mapa da auditoria de 2026-12-08 (82 rotas)~~ ? riscado, mantido como historico
>
> O mapa antigo listava 84 rotas para 83 componentes, `App.tsx:218-301`, `ProtectedRoute`
> universal e a contagem `publicas 6 / auth 40 / manager 9 / admin 29`. Fica substituido pelo mapa
> recontado na E185 abaixo (97 rotas). O historico integral esta no git (`git show 16f8079bc:docs/estado/01-paginas-e-rotas.md`).

## Mapa de rotas (recontagem E185, 2026-12-31)

Fonte: `src/App.tsx` (primeira contagem pela E185). `rg -c "<Route path" src/App.tsx` = **97**; a tabela abaixo tem **97** linhas.

| Rota | Tela | Guarda (`App.tsx`) |
|---|---|---|
| `/` | Index | ProtectedRoute (auth) |
| `/auth` |  | redirect |
| `/forgot-password` |  | redirect |
| `/reset-password` |  | redirect |
| `/verificar` | CertificateVerify | publica sem guard (intencional) |
| `/verificar/:code` | CertificateVerify | publica sem guard (intencional) |
| `/security` | SecurityDashboard | ProtectedRoute requiredRole=admin |
| `/profile` | Profile | ProtectedRoute (auth) |
| `/manager` | ManagerDashboard | ProtectedRoute requiredRole=manager |
| `/quest-builder` | QuestBuilder | ProtectedRoute requiredRole=manager |
| `/reports` | EngagementReports | ProtectedRoute requiredRole=manager |
| `/audit` | AuditLogs | ProtectedRoute requiredRole=admin |
| `/admin/registros-excluidos` | RegistrosExcluidos | ProtectedRoute requiredRole=admin |
| `/analytics` | RealTimeAnalytics | ProtectedRoute requiredRole=admin |
| `/trails` | LearningTrails | ProtectedRoute (auth) |
| `/trails/:id` | TrailDetail | ProtectedRoute (auth) |
| `/ponto` | Attendance | ProtectedRoute (auth) |
| `/executivo` | ExecutiveDashboard | ProtectedRoute requiredRole=admin |
| `/feed` | SocialFeed | ProtectedRoute (auth) |
| `/conquistas` | Achievements | ProtectedRoute (auth) |
| `/notificacoes` | Notifications | ProtectedRoute (auth) |
| `/estatisticas` | PersonalStats | ProtectedRoute (auth) |
| `/loja` | Shop | ProtectedRoute (auth) |
| `/eventos/:eventId` | SeasonalEventDetail | ProtectedRoute (auth) |
| `/duelos` | Duels | ProtectedRoute (auth) |
| `/roleta` | LuckyWheelPage | ProtectedRoute (auth) |
| `/roleta/admin` | LuckyWheelAdmin | ProtectedRoute requiredRole=admin |
| `/missoes/admin` | MissoesDepartamentoAdmin | ProtectedRoute requiredRole=admin |
| `/leilao` | AuctionsPage | ProtectedRoute (auth) |
| `/leilao/admin` | AuctionsAdmin | ProtectedRoute requiredRole=admin |
| `/previsoes` | PredictionMarketsPage | ProtectedRoute (auth) |
| `/previsoes/admin` | PredictionAdminPage | ProtectedRoute requiredRole=admin |
| `/raspadinha` | ScratchCardPage | ProtectedRoute (auth) |
| `/album` | CardAlbumPage | ProtectedRoute (auth) |
| `/relampago` | LightningQuizPage | ProtectedRoute (auth) |
| `/bingo` | BingoPage | ProtectedRoute (auth) |
| `/memoria` | MemoryGamePage | ProtectedRoute (auth) |
| `/sequencia` | SequenceGamePage | ProtectedRoute (auth) |
| `/tabuleiro` | BoardTrailPage | ProtectedRoute (auth) |
| `/pergunta-do-dia` | DailyWagerPage | ProtectedRoute (auth) |
| `/sequencia/admin` | SequenceProcedureAdminPage | ProtectedRoute requiredRole=admin |
| `/memoria/admin` | MemoryDeckAdminPage | ProtectedRoute requiredRole=admin |
| `/tabuleiro/admin` | BoardTrailAdminPage | ProtectedRoute requiredRole=admin |
| `/pergunta-do-dia/admin` | WagerQuestionAdminPage | ProtectedRoute requiredRole=admin |
| `/torneios` | TournamentsPage | ProtectedRoute (auth) |
| `/guerra-departamentos` | DepartmentWarPage | ProtectedRoute (auth) |
| `/chefao` | BossBattlePage | ProtectedRoute (auth) |
| `/quiz` | DailyQuiz | ProtectedRoute (auth) |
| `/quiz/admin` | QuizAdmin | ProtectedRoute requiredRole=manager |
| `/admin` | AdminPanel | ProtectedRoute requiredRole=admin |
| `/bi` | BIDashboard | ProtectedRoute requiredRole=manager |
| `/goals` | Goals | ProtectedRoute (auth) |
| `/minhas-missoes` | MinhasMissoes | ProtectedRoute (auth) |
| `/minhas-tarefas` | MinhasTarefas | ProtectedRoute (auth) |
| `/admin/pesos-de-tarefa` | PesosDeTarefa | ProtectedRoute requiredRole=manager |
| `/engajamento` | ContinuousEngagement | ProtectedRoute (auth) |
| `/engajamento/diagnostico` | ClimateDiagnostics | ProtectedRoute requiredRole=manager |
| `/engajamento/opinioes` | OpinionChannel | ProtectedRoute (auth) |
| `/planos-acao` | ActionPlans | ProtectedRoute requiredRole=manager |
| `/engajamento/nr1` | Nr1Risks | ProtectedRoute requiredRole=manager |
| `/checkins` | Checkins | ProtectedRoute requiredRole=manager |
| `/pdi` | Pdi | ProtectedRoute (auth) |
| `/competencias/admin` | CompetenciasAdmin | ProtectedRoute requiredRole=admin |
| `/leagues` | Leagues | ProtectedRoute (auth) |
| `/mentoria` | Mentoria | ProtectedRoute (auth) |
| `/surveys` | Surveys | ProtectedRoute (auth) |
| `/clima` | ClimateSurveys | ProtectedRoute (auth) |
| `/clima/admin` | ClimateSurveyAdmin | ProtectedRoute requiredRole=manager |
| `/feedback` | Feedback | ProtectedRoute (auth) |
| `/announcements` | Announcements | ProtectedRoute (auth) |
| `/security-dashboard` |  | redirect |
| `/admin/permissions` | PermissionsAdmin | ProtectedRoute requiredRole=admin |
| `/admin/api-keys` | ApiKeysAdmin | ProtectedRoute requiredRole=admin |
| `/admin/chaves-360` | ChavesIndicadores360 | ProtectedRoute requiredRole=admin |
| `/admin/telemetria` | AdminTelemetria | ProtectedRoute requiredRole=admin |
| `/admin/webhooks` | WebhooksAdmin | ProtectedRoute requiredRole=admin |
| `/admin/webhooks/executive` | WebhooksExecutive | ProtectedRoute requiredRole=admin |
| `/admin/security-runbook` | SecurityRunbook | ProtectedRoute requiredRole=admin |
| `/admin/security-digests` | SecurityDigests | ProtectedRoute requiredRole=admin |
| `/admin/reliability` | ReliabilitySLO | ProtectedRoute requiredRole=admin |
| `/admin/error-budget` | ErrorBudget | ProtectedRoute requiredRole=admin |
| `/admin/burn-rate` | BurnRate | ProtectedRoute requiredRole=admin |
| `/admin/runbook/:type` | Runbook | ProtectedRoute requiredRole=admin |
| `/admin/incident-metrics` | IncidentMetrics | ProtectedRoute requiredRole=admin |
| `/admin/postmortems` | Postmortems | ProtectedRoute requiredRole=admin |
| `/admin/atributos-demograficos` | DemographicAttributesAdmin | ProtectedRoute requiredRole=manager |
| `/admin/executive-report` | ExecutiveMonthlyReport | ProtectedRoute requiredRole=admin |
| `/admin/webhooks/new` | WebhookSubscriptionNew | ProtectedRoute requiredRole=admin |
| `/admin/webhooks/:id` | WebhookSubscriptionDetail | ProtectedRoute requiredRole=admin |
| `/loja/admin` | ShopAdmin | ProtectedRoute requiredRole=admin |
| `/campanhas` | SalesCampaigns | ProtectedRoute (auth) |
| `/campanhas/historico` | CampaignHistory | ProtectedRoute (auth) |
| `/campanhas/equipes` | CampaignTeamsDashboard | ProtectedRoute (auth) |
| `/campanhas/:id` | SalesCampaignDetail | ProtectedRoute (auth) |
| `/campanhas/:id/ranking-equipes` | CampaignTeamRanking | ProtectedRoute (auth) |
| `/admin/saude-navegacao` | AdminSaudeNavegacao | publica sem guard (intencional) |
| `*` | NotFound | publica (catch-all `NotFound`) |

Contagem: 44 auth, 33 admin, 12 manager, 3 publicas (`/verificar`, `/verificar/:code`, `/admin/saude-navegacao`), 4 redirects (`/auth`, `/forgot-password`, `/reset-password`, `/security-dashboard`) e o catch-all `*`.

### (a) Paginas SEM rota (orfaos)
áginas SEM rota (órfãs)
**Nenhuma.** `ls src/pages` = 82 arquivos; componentes distintos referenciados em `<Route element>` = 82;
`comm -23 allpages routed` = vazio.

### (b) Rotas apontando para componente inexistente
**Nenhuma.** `comm -13 allpages routed` = vazio. Todos os 82 `lazy(() => import("./pages/X"))`
(`App.tsx:30-109`) e os 2 imports eager (`App.tsx:26-27`) resolvem para arquivos existentes.

### (c) Protegidas vs publicas (recontagem E185)
> ~~Contagem de 2026-12-08: 6 publicas, 40 auth, 9 manager, 29 admin.~~ Recontagem do dia (97 rotas de `src/App.tsx`):
- **Publicas sem guard (3 rotas):** `/verificar`, `/verificar/:code` (por design) e `/admin/saude-navegacao`.
- **Redirects (4):** `/auth`, `/forgot-password`, `/reset-password` (para `/` se ja logado) e `/security-dashboard` (para `/security`).
- **Catch-all `*`:** NotFound.
- **So autenticacao (`ProtectedRoute` sem role): 44 rotas.**
- **`requiredRole="manager"`: 12 rotas.**
- **`requiredRole="admin"`: 33 rotas.**
- Nenhuma rota usa `requiredPermission`, `requiredPermissions`, `minLevel` ou `requireAll`, embora
  `ProtectedRoute` suporte todos (`ProtectedRoute.tsx:41-47`) — capacidade RBAC granular construída
  e 100 % não utilizada no roteamento.

---

## Páginas órfãs
Nenhuma no sistema inteiro (verificado sobre as 82 páginas, não só o lote B).
Contraponto: **`/security` e `/security-dashboard` são duas rotas para o mesmo domínio**, com guards
diferentes. Os painéis admin (`BlockedIPsPanel`, `LoginAttemptsPanel`, `RateLimitRulesPanel`) não são
perdidos: são renderizados dentro de `SecurityAdminTab.tsx:59-62`; em `SecurityDashboard.tsx:17-19`
sobraram imports não usados (revalidado em 2026-12-08).

---

## Tabela de classificação — LOTE B (41 páginas)

Legenda de origem: `sb.from/rpc` = chamada direta no arquivo; `hook→service` = via hook em `src/hooks`
verificado como tendo acesso a dados; `edge` = `invokeEdgeSafe`.

| Página | Rota | Classificação | Evidência arquivo:linha | Tabelas/RPC | O que falta |
|---|---|---|---|---|---|
| LuckyWheelAdmin | `/roleta/admin` (admin) | ✅ IMPLEMENTADO_TOTAL | `LuckyWheelAdmin.tsx:24-29` (4 hooks CRUD), `:30-36` odds lib | hook→`useLuckyWheel` (11 refs, `src/hooks/useLuckyWheel.ts`) | — |
| LuckyWheelPage | `/roleta` (auth) | ✅ IMPLEMENTADO_TOTAL | `LuckyWheelPage.tsx:27-29`, spin real `:45`, trata `already_spun` `:49` | `spin_lucky_wheel`, `get_lucky_wheel_status`, `get_lucky_wheel_prizes_display` (as 3 existem no banco) | — |
| ManagerDashboard | `/manager` (manager) | ✅ IMPLEMENTADO_TOTAL | dados reais: `questsTotal` vem de `progressoPorUsuario` `:86-105`, filtro por departamento `:107` e `:202`, export com `handleExport` `:126`; `avgCompletionLabel` `:118` é usado em `:138/:147/:219` e mostra `—` (não `null%`) quando não há quest — revalidado em 2026-12-11 | hook→`useProfiles`, `useDepartments` | `__isScrolled` `:55` segue morto (cosmético, sem efeito no que aparece) |
| MemoryDeckAdminPage | `/memoria/admin` (admin) | ✅ IMPLEMENTADO_TOTAL | `MemoryDeckAdminPage.tsx:15-20` (CRUD baralhos/pares) | hook→`useMemoryGame` (11 refs) | — |
| MemoryGamePage | `/memoria` (auth) | ✅ IMPLEMENTADO_TOTAL | `MemoryGamePage.tsx:13-19` start/finish sessão; empty state honesto `:93` | `start_memory_session`, `finish_memory_session`, `get_memory_leaderboard` (existem) | — |
| NotFound | `*` (pública) | ✅ IMPLEMENTADO_TOTAL | `NotFound.tsx:14-80`; log só em DEV `:10-12` | n/a (sem dados por design) | — |
| Nr1Risks | `/engajamento/nr1` (manager) | ✅ IMPLEMENTADO_TOTAL | `Nr1Risks.tsx:48-52` matriz+resumo+geração de plano; export CSV `:66-74` e PDF `:76-84` | `get_nr1_risk_matrix`, `get_nr1_summary`, `generate_action_plan_from_nr1_category` (existem) | imports mortos `Button`/`MobilePageLayout`/`Nr1RiskMatrix`? — **não**, `Nr1RiskMatrix` é usado; só limpeza menor |
| OpinionChannel | `/engajamento/opinioes` (auth) | ✅ IMPLEMENTADO_TOTAL | `OpinionChannel.tsx:53-59` feed mine/queue + toggle apoio; gate RBAC interno `:47-48` | `get_opinion_feed`, `toggle_opinion_support` (existem) | import morto `MobilePageLayout` (`:4`) |
| PermissionsAdmin | `/admin/permissions` (admin) | ✅ IMPLEMENTADO_TOTAL | `PermissionsAdmin.tsx:25` `usePermissions`; contagem real `:31-33` | `sb.from("user_roles")` + hook `usePermissions` (8 refs) | 5 imports mortos (`:4-6`) |
| PersonalStats | `/estatisticas` (auth) | ✅ IMPLEMENTADO_TOTAL | 3 queries próprias `:33`, `:49`, `:64`; gráficos alimentados `:135-140`, `:151` | `audit_logs`, `user_achievements`, `quest_assignments` | imports mortos `AppSidebar` `:8`, `MobilePageLayout` `:10` |
| Postmortems | `/admin/postmortems` (admin) | ✅ IMPLEMENTADO_TOTAL | leitura `:313`, `:329`; CRUD ações `:735`, `:751`, `:766`, `:775`; update `:919`, `:943` | `postmortems`, `postmortem_actions` | imports mortos `Input` `:8`, `Textarea` `:10` |
| PredictionAdminPage | `/previsoes/admin` (admin) | ✅ IMPLEMENTADO_TOTAL | `PredictionAdminPage.tsx:44-45`; watchdog real `:62-71` | hook→`usePredictionMarkets`; `create_prediction_market`, `transition_prediction_market`, `settle_prediction_market` (existem) | — |
| PredictionMarketsPage | `/previsoes` (auth) | ✅ IMPLEMENTADO_TOTAL | `:18-19` mercados+apostas; exposição `:22`, ordenação `:29`, busca `:30` | hook→`usePredictionMarkets` (7 refs) | "Volte em breve" `:143` é empty state legítimo, não placeholder |
| Profile | `/profile` (auth) | ✅ IMPLEMENTADO_TOTAL | fetch real, update de nome com erro tratado (revalidado em 2026-12-11); a engrenagem leva a `/security` `:221`; `SoundSettingsCard` `:304`, `AccessibilitySettings` `:306` e `PasskeysPanel` fazem parte da tela | `profiles` (`PROFILE_SAFE_COLUMNS`), `user_devices`, `user_passkeys` | — |
| QuestBuilder | `/quest-builder` (manager) | ✅ IMPLEMENTADO_TOTAL | insert quest `:55-60` + steps `:64-66`; validação `:49-51`; erro tratado `:73-76` | `custom_quests`, `quest_steps` | — |
| QuizAdmin | `/quiz/admin` (manager) | ✅ IMPLEMENTADO_TOTAL | `QuizAdmin.tsx:26-29` CRUD completo + toggle; stats `:9-11` | hook→`useQuizQuestions` (8 refs); `get_quiz_category_stats` (existe) | — |
| ~~RateLimitDashboard~~ | **riscado (E185): componente removido; a tela `/security` hoje e `SecurityDashboard` (ver mapa de rotas acima)** | - | - | - | - |
| RealTimeAnalytics | `/analytics` (admin, `App.tsx:272`) | ✅ IMPLEMENTADO | dados reais `:44-45`; realtime channel `:49-50`; rota com `requiredRole="admin"` | `audit_logs` (RLS: admin vê tudo, manager vê time, user só o próprio — verificado no banco) | Guard aplicado em 2026-12-11: só admin chega à página, então o rótulo "Monitoramento do sistema" corresponde ao dado retornado |
| ReliabilitySLO | `/admin/reliability` (admin) | ✅ IMPLEMENTADO_TOTAL | `:49` `get_reliability_slo`, `:61` `get_reliability_timeline`; export CSV `:129` | ambas RPCs **existem no banco** | Casts `(supabase.rpc as any)` `:49`, `:61` — tipos não gerados |
| ResetPassword | `/reset-password` (pública) | ✅ IMPLEMENTADO_TOTAL | sessão `:43`/`:72`, `setSession` `:91`, `updateUser` `:120`, `signOut` `:140`; zod+react-hook-form `:4-6` | `supabase.auth` | imports mortos `Input` `:9`, `FormField` `:11` |
| Runbook | `/admin/runbook/:type` (admin) | ✅ IMPLEMENTADO_TOTAL | conteúdo estático `getRunbook` `:94` (`src/lib/runbooks.ts`, 467 linhas — documentação, por design); execução real: timeline `:102-106`, `log_runbook_step` `:120-122`, notas `:152` | `runbook_executions`, `log_runbook_step` (existe) | import morto `Textarea` `:10`; conteúdo do runbook não editável por UI. `SecurityAlertsPanel` abre esta rota quando o `alert_type` tem playbook e só cai no card de `SecurityRunbook` quando não tem |
| SalesCampaignDetail | `/campanhas/:id` (auth) | ✅ IMPLEMENTADO_TOTAL | `useSalesCampaign` `:4`; enroll em massa `:279`; painéis reais `:15-19` | hook→`useSalesCampaigns` (11 refs); `apply_campaign_import`, `recalc_campaign_progress` (existem) | import morto `Input` `:9`; `CampaignProgressChart` `:231`, `CampaignTeamsPanel` `:244` e `CampaignImportDialog` `:268` **estão renderizados** — revalidado em 2026-12-08 |
| SalesCampaigns | `/campanhas` (auth) | ✅ IMPLEMENTADO_TOTAL | `:25` lista real, filtro depto `:34-38`, gate criação `:28` | hook→`useSalesCampaigns` | — |
| ScratchCardPage | `/raspadinha` (auth) | ✅ IMPLEMENTADO_TOTAL | `:40-41`; reveal real `:51`, trata `no_prizes` `:55` | `reveal_scratch_card`, `grant_scratch_card` (existem) | — |
| SeasonalEventDetail | `/eventos/:eventId` (auth) | ✅ IMPLEMENTADO_TOTAL | `:12` detalhe + claim de recompensa | hook→`useSeasonalEvents` (5 refs) | imports mortos `CardHeader`/`CardTitle` `:8` |
| SecurityDashboard | `/security` (admin, `App.tsx:266`; `/security-dashboard` redireciona em `:327`) | ✅ IMPLEMENTADO_TOTAL | `get_security_stats` (RPC exige admin no servidor); os painéis `BlockedIPsPanel`/`RateLimitRulesPanel`/`LoginAttemptsPanel` são renderizados em `SecurityAdminTab.tsx:59-62`; a pontuação da conta saiu da página e virou `src/lib/pontuacaoSeguranca.ts` (função pura, pesos declarados na própria tela, testes em `src/test/pontuacaoSeguranca.test.ts`) — revalidado em 2026-12-11 | `get_security_stats`, `cleanup_old_security_logs`, `user_devices`, `new_device_alerts` | Gate por aba é dispensável: a rota inteira já é `RotaProtegida role="admin"` |
| SecurityDigests | `/admin/security-digests` (admin) | ✅ IMPLEMENTADO_TOTAL | leitura `:47`; mutation `:57` chama `acknowledge_security_digest` (cast `as any` em `:56`), **RPC revalidada em 2026-12-08: existe** — `supabase/migrations/20261122140000_acknowledge_security_digest.sql:8` `CREATE OR REPLACE FUNCTION public.acknowledge_security_digest(p_week_key text)` + `REVOKE` `:41` / `GRANT` `:42`, e listada no snapshot do banco | `get_security_digest_history` ✅ existe / `acknowledge_security_digest` ✅ existe | Remover o cast `as any` e regenerar os tipos (`types.ts` ainda não lista a função) |
| SecurityRunbook | `/admin/security-runbook` (admin) | ✅ IMPLEMENTADO_TOTAL | `:262` MTTR por tipo, `:285` `sla_targets`; heatmap `:9`; export CSV `:12` | `get_alert_mttr_by_type_7d` (existe), `sla_targets` | import morto `Input` `:8`; `SlaTargetEditor` **renderizado** `:473` — revalidado em 2026-12-08 |
| SequenceGamePage | `/sequencia` (auth) | ✅ IMPLEMENTADO_TOTAL | `:12-17` procedimentos/histórico/submit | `get_sequence_play_set`, `submit_sequence_attempt` (existem) | — |
| SequenceProcedureAdminPage | `/sequencia/admin` (admin) | ✅ IMPLEMENTADO_TOTAL | `:32-37` CRUD; stats `:30` | `save_sequence_procedure`, `get_sequence_procedure_stats` (existem) | — |
| Shop | `/loja` (auth) | ✅ IMPLEMENTADO_TOTAL | `:10` rewards+compra, `:11` saldo, `:15` service | hook→`useShop` (15 refs) | "TODOS" `:143` é rótulo de filtro, não TODO; import morto `Skeleton` `:22` |
| MinhasMissoes | `/minhas-missoes` (auth) | ✅ IMPLEMENTADO_TOTAL | `:11-15` hooks de quests (`useMyAssignments`, `useQuestSteps`, `useUpdateQuestProgress`, `useCompleteQuest`); `:20-23` leitura; estados loading/erro/vazio | `custom_quests`, `quest_assignments`, `quest_steps`; RPC `complete_quest_assignment` | Conclusao de etapa exige todos os passos anteriores; XP/coins creditados no servidor |
| ShopAdmin | `/loja/admin` (admin) | ✅ IMPLEMENTADO_TOTAL | casca de 56 linhas, mas delega a 3 managers reais `:4-6` / `:42`,`:46`,`:50` — RewardsManager 216 ln/9 refs, PurchasesManager 182 ln/4, PromotionsManager 221 ln/11 | via componentes | — |
| SocialFeed | `/feed` (auth) | ✅ IMPLEMENTADO_TOTAL | `:77` feed real (100 itens), filtros por tipo/período/data `:101-131` | hook→`useSocialFeed` | imports mortos `SectionErrorBoundary` `:43`, `MobilePageLayout` `:44`, `CalendarComponent` `:42` |
| Surveys | `/surveys` (auth) | ✅ IMPLEMENTADO_TOTAL | casca de 41 linhas `:10-41` delegando a `PulseSurveyWidget` (242 linhas, com acesso a dados) `:23` | via componente | Página em si é só layout — risco baixo, mas nenhuma lógica própria |
| TournamentsPage | `/torneios` (auth) | ✅ IMPLEMENTADO_TOTAL | `:16-22` join/start/report/bracket | `list_tournaments`, `join_tournament`, `start_tournament`, `report_tournament_match`, `get_tournament_bracket` (todas existem) | — |
| TrailDetail | `/trails/:id` (auth) | ✅ IMPLEMENTADO_TOTAL | `:120-128` trilha+módulos+progresso+enroll+complete; gate autoria `:134-135` | hook→`useTrails` (20 refs) | import morto `Progress` `:11`; `simulation` `:28` é um tipo de módulo, não simulação de dado |
| WagerQuestionAdminPage | `/pergunta-do-dia/admin` (admin) | ✅ IMPLEMENTADO_TOTAL | `:25-31` CRUD + orçamento; import em massa `:20`, integridade `:22`, export `:42` | `save_wager_question`, `list_wager_questions` (existem) | "Simulação de exposição" `:464` é cálculo de orçamento, não mock; import morto `WagerMonthlyExposureCard` `:21` |
| WebhookSubscriptionDetail | `/admin/webhooks/:id` (admin) | ✅ IMPLEMENTADO_TOTAL | `:70` assinatura, `:84` alertas, `:128` `get_webhook_delivery_logs`, reenvio via edge `:152`/`:207` | `webhook_subscriptions`, `security_alerts`, `get_webhook_delivery_logs` (existe), edge `webhook-dispatcher` (existe) | Cast manual de `supabase.rpc` `:128-132` |
| WebhookSubscriptionNew | `/admin/webhooks/new` (admin) | ✅ IMPLEMENTADO_TOTAL | insert real `:93`; geração de segredo `:12` | `webhook_subscriptions` | import morto `Textarea` `:9` |
| WebhooksAdmin | `/admin/webhooks` (admin) | ✅ IMPLEMENTADO_TOTAL | `:74`, `:85`, `:104` (3 RPCs), `:116` assinaturas, teste via edge `:153` | as 3 RPCs existem; edge `webhook-dispatcher` existe | `Checkbox` usado `:309`/`:352`; **`EditWebhookDialog` renderizado `:415` e `BulkRotateDialog` `:420`, com o botão que abre a rotação em massa em `:280`** — revalidado em 2026-12-08: a nota antiga ("importados e não renderizados") era falsa |
| WebhooksExecutive | `/admin/webhooks/executive` (admin) | ✅ IMPLEMENTADO_TOTAL | `:52` métricas 7d + gráficos `:10` | `get_webhook_executive_metrics_7d` (existe) | — |

**Contagem do lote B:** ✅ 126 · 🟨 0 · 🟦 0 · ⬛ 0.

Varredura ativa de smells no lote inteiro (41 arquivos, 11 909 linhas):
`Math.random()` → **0 ocorrências**. `TODO`/`FIXME`/`HACK`/`XXX` reais → **0**
(único match, `SalesCampaignDetail.tsx:279`, é a palavra "TODOS" em texto de confirmação).
`mock`/`dummy`/`fake`/`stub`/`WIP`/"em desenvolvimento" → **0**.
`onClick={() => {}}` → **0**. "em breve" → **3**, todas empty states legítimos
(`PredictionMarketsPage.tsx:143`, `AuctionsPage.tsx:55`, `TeamCertificationsPanel.tsx:120`); o
placeholder de `Profile.tsx:147` não existe mais e o ícone de engrenagem do cabeçalho já navega para
`/security` (`Profile.tsx:222-224`). Botões sem handler → **0** na revalidação de 2026-12-11:
"Enviar reconhecimento" (`ManagerDashboard.tsx:254`) abre o diálogo de kudos via
`DialogTrigger asChild`, e `avgCompletionLabel` é usado em `:138`, `:147` e `:219` — não é cálculo morto.

---

## Achados graves

**1. ~~`acknowledge_security_digest` não existe~~ — RESOLVIDO. Revalidado em 2026-12-08: a RPC existe desde a migration `20261122140000_acknowledge_security_digest.sql`.**
`src/pages/SecurityDigests.tsx:57` chama a RPC atrás de um cast `(supabase.rpc as any)` (com
`eslint-disable` na linha `:56`), o que silenciou o erro de tipo. Ela foi criada depois da auditoria; a verificação da época (0 ocorrências em `supabase/migrations/`) descrevia o estado anterior. O botão está
renderizado e habilitado em `SecurityDigests.tsx:195-196` e a chamada passa a resolver quando os tipos forem regenerados.
O lado de leitura (`get_security_digest_history` retorna `ack_count`,
`acknowledged_by_me`, `acknowledgments` — tipados em `:24-25`) e o de escrita estão completos.
**O cast `as any` é o que esconde a falta da função em `types.ts`.**

**2. ~~`/security-dashboard` é rota admin sem guard admin~~ — RESOLVIDO. Revalidado em 2026-12-08: `App.tsx:325` redireciona `/security-dashboard` para `/security`, que exige `role="admin"` (`App.tsx:265`).**
Descrição original da auditoria (histórica): `App.tsx` registrava `SecurityDashboard` com
`<ProtectedRoute>` sem `requiredRole`, enquanto o gêmeo `/security` → `RateLimitDashboard` exigia admin.
A página expõe uma aba "Avançado" (`SecurityDashboard.tsx:127`, `:151-153`) com `SecurityAdminTab`
incluindo a mutation de `cleanup_old_security_logs` (`:84-96`) e estatísticas globais (`top_blocked_ips`,
`:41`). Nunca foi vazamento: `get_security_stats` chama `PERFORM public._require_admin()`
(`supabase/migrations/20260711194726_*.sql:69`) e a RLS de `audit_logs` é correta. O que faltava era
defesa em profundidade no cliente — hoje `/security-dashboard` nem é servida: redireciona para
`/security`, que exige admin.

**3. ~~Componentes de negócio importados e nunca renderizados~~ — RESOLVIDO. Revalidado em 2026-12-08.**
A auditoria listava features inteiras penduradas em imports; hoje todas estão renderizadas:
`WebhooksAdmin.tsx:415` `EditWebhookDialog` e `:420` `BulkRotateDialog`;
`SecurityRunbook.tsx:473` `SlaTargetEditor`; `SalesCampaignDetail.tsx:231` `CampaignProgressChart` e
`:268` `CampaignImportDialog`; `SecurityDashboard` renderiza `BlockedIPsPanel`, `RateLimitRulesPanel` e
`LoginAttemptsPanel`. Era trabalho parcial de um agente anterior, concluído depois da auditoria.

**4. ~~`ManagerDashboard` calcula métricas de equipe sobre dados fabricados no cliente~~ — RESOLVIDO.
Revalidado em 2026-12-08.** O `questsTotal: 50` fixo saiu: `progressoPorUsuario` (`ManagerDashboard.tsx:66-77`)
conta `quest_assignments` das quests ativas por `user_id`, e `questsAssigned`/`questsTotal` vêm desse
mapa (`:89-91`). `department` vem de `departmentNameByUserId` (`:55-63`, join `team_members` ×
`departments`), então o filtro de departamento traz membros reais. `avgCompletion` (`:108-118`) usa
`questsCompleted / questsTotal` reais e mostra `—` quando ninguém tem quest atribuída. O botão de
exportar tem handler (`handleExport`, `:129-176`) com CSV/Excel/PDF. Os deltas fixos `+5%` e `+2` também não existem mais no arquivo (grep vazio), e os
botões de ação rápida que restaram têm handler.

**5. `/analytics` promete visão de sistema e entrega escopo pessoal para não-admin (resolvido em 2026-12-11).**
~~`src/App.tsx:231` protege `RealTimeAnalytics` só por autenticação,~~ embora a própria página se declare
subordinada ao admin (`backFallback="/admin"`, `RealTimeAnalytics.tsx:110`) e se intitule
"Monitoramento de atividade do sistema" (`:124`) com card "Usuários mais ativos" (`:139`). A RLS de
`audit_logs` (verificada no banco: policies `Admins can view all` / `Managers can view team` /
`Users can view own`) faz um colaborador comum ver apenas os próprios registros — os KPIs
(`:100-105`) e o ranking (`:88-92`) então exibem números corretos para o *dado retornado* mas
falsos para o *rótulo apresentado*. Risco de decisão errada, não de vazamento.

**Observação transversal:** `ProtectedRoute` suporta `requiredPermission`, `requiredPermissions` e
`minLevel` (`src/components/rbac/ProtectedRoute.tsx:41-47`, `:70-76`) e o sistema tem uma
`PermissionsAdmin` funcional gerindo permissões granulares — mas **nenhuma das 83 rotas usa qualquer
uma dessas opções**. Todo o RBAC de roteamento se resume a `requiredRole` "admin"/"manager".
