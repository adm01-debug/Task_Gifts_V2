# Dimensão 2 — Componentes

> ### ⚠️ STATUS ATUAL (2026-12-11, revalidado em 2026-12-13) — leia antes da tabela abaixo
> A linha "IpAccessGuard" e o "Achado grave 1" abaixo descrevem o gate de IP whitelist como no-op
> permanente porque `VITE_DEPLOYED_EDGE_FUNCTIONS` estava vazia. **Isso foi corrigido em 2026-12-09**
> (`docs/pendencias/06-secret-edge-allowlist-ausente.md`, CONCLUÍDO) e **verificado ao vivo hoje**
> no bundle publicado (`requestId-*.js`): `verify-ip` está no `Set` compilado da allowlist em
> produção. O guard chama a função normalmente — não é mais um achado aberto.
>
> **Revalidação de 2026-12-13 (Management API + leitura de código):** 22 edge functions estão
> `ACTIVE` no projeto; `.env.example:31` lista as 16 usadas pelo frontend; as 6 restantes são jobs de
> cron sem chamador em `src/`. O 2FA foi movido para o servidor (PR #746) e o WebAuthn já verifica
> assinatura na edge `passkey-auth`. Os achados de segurança desta página marcados com ✅ estão
> corrigidos no código; o que segue aberto é apenas a **aplicação da DDL `20261250000000` em produção**.

> ### Varredura de fechamento (2026-12-12) — todas as seções lidas linha a linha
> As três últimas seções sem revisão integral — **Gamificação** (`:457-603`), **RH e Gestão** (`:604-766`) e
> **UI, Segurança, Auth e Mobile** (`:767-1037`) — foram lidas por inteiro nesta data. Resultado: nenhum
> botão sem handler, nenhum número inventado e nenhum dado mock órfão encontrados. Dois achados graves
> foram reabertos e fechados com veredito: o do geo-blocking (item 3 de UI, aplicado pela PR #789) e o
> inventário de RH, cujas 15 features dormentes são **falta de adoção**, não defeito de código.

> Documento de detalhe da auditoria de estado — 461 arquivos em src/components.
> Evidência em `arquivo:linha`. Correções da Fase D estão em `ESTADO_ATUAL.md` e em `04-dados-e-runtime.md`.
> Runtime de build/teste = **verificado na CI** (`.github/workflows/ci.yml`: `bun install --frozen-lockfile`,
> `bun run lint`, `bun run typecheck`, `bun run test:ci` com cobertura, `bun run build` e gates E2E).
> A nota original ("node_modules ausente no ambiente da auditoria") descrevia só a máquina de quem auditou.

> **Revalidado em 2026-12-08.** As linhas marcadas como revalidadas foram conferidas contra o
> código da `main`: botões que esta auditoria dava como "sem handler" têm `onClick`, e
> `PDIAlertsPanel` não possui botão algum. Use ~~riscado~~ como sinal de achado já resolvido.

---

## Raiz A

# Auditoria — Lote comproot-A (40 componentes raiz de `src/components`, 9.099 linhas)

Método: leitura integral dos 40 arquivos + grep de importadores em todo `src` (incl. lazy/import()/string).
Todas as linhas citadas foram verificadas. Nenhum arquivo foi editado.

## Tabela

| Componente | Classificação | Consumidores (arquivo:linha) | Origem dos dados | Evidência | O que falta |
|---|---|---|---|---|---|
| AICoachDialog | ✅ TOTAL | `src/components/MobileDrawer.tsx:7,256`; `src/components/dashboard/DashboardHeader.tsx:11,204` | `useAICoach` → `fetch` p/ edge fn `ai-coach` (`src/hooks/useAICoach.ts:15,52`) + `usePublishedTrails` | Chat real. Copiar (`copiedIndex` em `:365`) e repetir (`:376`) são renderizados; `handleSubmit` valida com `aiCoachMessageSchema.safeParse` antes de chamar a edge (`:152`); `useCurrentProfile` do dialog era duplicata do hook (`useAICoach.ts:56`) e saiu; `isExpanded`, `activeTab`, `Tabs*` e `Badge` eram estado/import morto e foram removidos | — |
| AchievementSystem | 🟨 PARCIAL | `src/contexts/AchievementNotificationContext.tsx:2`; `src/pages/Index.tsx:10,141` | Props (`achievements[]`) — o Provider é alimentado por `useAchievements.ts:40`, `useBehavioralBadges.ts:37`, `useProfiles.ts:100` | Caminho real = Provider (`Providers.tsx:48`). Já o `useAchievements()` local em `Index.tsx:59` só desestrutura `achievements/hideAchievement/levelUp/closeLevelUp` — **`showAchievement`/`triggerLevelUp` desse hook não são chamados em lugar nenhum do repo** (grep: só a definição em `AchievementSystem.tsx:293,301`) | O `<AchievementContainer>` de `Index.tsx:141` é duplicata permanentemente vazia (state local nunca escrito). Remover ou ligar |
| ActivityComments | ✅ TOTAL | `src/components/SocialFeed.tsx:12,168` | `useActivityComments/useAddComment/useDeleteComment` (:9) | CRUD completo com optimistic delete (:43-48) e auth guard (:35) | — |
| ActivityHeatmap | ✅ TOTAL | `src/components/dashboard/ActivityHeatmapWidget.tsx:9` | `useActivityHeatmapData()` (`ActivityHeatmap.tsx:322-352`) consulta `audit_logs` do usuário nos últimos 364 dias, ordenado para o recorte de 1000 linhas do PostgREST | O mock com `Math.random()` saiu; o widget é adiado (etapa 126) e o `if (map.get(k) \|\| 0 > 0)` de precedência não existe mais | — |
| ActivityReactions | ✅ TOTAL | `src/components/SocialFeed.tsx:13,161` | `useToggleReaction` (:6) + `AVAILABLE_REACTIONS` de `activityReactionsService` (:8) | Mutation real, guard de user (:22) | — |
| AnalyticsWidget | ✅ **Corrigido 2026-12-11** | `src/components/dashboard/DashboardRightColumn.tsx:10,165` | `useLeaderboard(50)` (:28) — métricas derivadas de profiles | ~~strings-placeholder `"+ativo"`, `"+acumulado"`~~ → substituídas por `${activeUsers} de ${totalUsers}` e `${totalXp}K pts`; `positive` agora dinâmico em todos os 4 itens. Não existe série histórica para deltas reais — mudança futura caso seja implementada. | — |
| AnnouncementsBoard | ✅ TOTAL | `src/components/dashboard/DashboardLeftColumn.tsx:10,81`; `src/pages/Announcements.tsx:2,18` | `useAnnouncements` (:13) — create/markAsRead/react | Todos os handlers ligados (:40-46, :63, :99) + EmptyState (:221) | — |
| AppSidebar | ✅ TOTAL | `src/pages/Index.tsx:6,154`; `src/pages/PersonalStats.tsx:8` | Array estático de navegação (:14-86) — legítimo (config de rotas) | Delega a `SidebarNavGroup/UserStats/Logo/Footer` (:11) | Badge fixo `badge: 2` em "Loja" (:83) é hardcoded |
| AttendanceCalendar | ✅ TOTAL | `src/pages/Attendance.tsx:12,139` | Props `records: AttendanceRecord[]` (:32) | Cálculo real de status/estatísticas (:48-95, :152-166) | — |
| AttendanceModule | 🟨 PARCIAL | `src/components/dashboard/DashboardRightColumn.tsx:6,130` | 6 hooks Supabase: `useAttendanceSettings/useUserStreak/useTodayAttendance/useRecentAttendance/useStreakLeaderboard/useProfiles` (:18-27) | Check-in/out reais (:174,192). Porém `const now = new Date()` (:45) e `currentTime` (:46) são calculados **no render sem `setInterval`** → o relógio de 5xl exibido em :122 fica congelado | Timer de 1s; a tolerância `isWithinTolerance` (:57) também nunca reavalia |
| AutoChallengesWidget | ✅ TOTAL | `src/components/dashboard/DashboardLeftColumn.tsx:11,58` | `useAutoChallenges()` (:18,36) | Progresso, stats e expiração vindos do hook (:64-66,100,115) | — |
| AvatarCustomizer | ✅ TOTAL | `src/components/ProfileAvatarSection.tsx:5,323` | `useAvatarItems/useAvatarConfig/useUnlockItem/usePurchaseItem/useUpdateAvatarConfig` (:10-16) | Equipar/comprar/desbloquear reais (:90-108) | — |
| AvatarPreview | ✅ TOTAL | `src/components/ProfileAvatarSection.tsx:4,133`; `src/pages/Profile.tsx:11,164` | `useAvatarItems/useAvatarConfig` (:3) | Composição real de background/frame/accessory/effect/badge (:57-61) | — |
| BehavioralBadgesWidget | ✅ TOTAL | `src/pages/Achievements.tsx:9,191` | `useBehavioralBadges` + `useUserAchievements` (:1,2) | `triggerCheck` ligado ao botão (:131); catálogo `badgesByCategory` vem do hook (:113) | ~~Cores hex fixas `bg-[#0A0C10]` (:98,116) fogem dos tokens de tema~~ — **Corrigido em 2026-12-12**: `grep -rn "0A0C10" src` retorna **zero** ocorrências em todo o `src/` |
| CampaignNotificationPreferences | ✅ TOTAL | `src/pages/Profile.tsx:21,234` | `useTypePreferences` (:8,56) → RPCs `user_wants_*_notification` | Matriz 5 tipos × 3 canais, todos os Switch ligados a `setCell` (:108); `priorityFor` é consumido em `useTypePreferences.ts:185` | — |
| CelebrationEffect | ✅ TOTAL | `src/components/AchievementSystem.tsx:7,62`; `src/pages/Shop.tsx:5,67` | Props `isActive/type` — `Math.random()` é para posição de partículas (:36,43), uso legítimo | Cleanup do timer correto (:75-82) | — |
| CelebrationsBanner | ✅ TOTAL | `src/components/dashboard/DashboardLeftColumn.tsx:8,35` | `useCelebrations()` → `todayCelebrations` (:21) | Dismiss persiste em `localStorage` por dia (`celebrations-banner-dismissed`), sobrevive a reload/navegação e expira sozinho no dia seguinte | — |
| CertificationsPanel | ✅ TOTAL | `src/pages/Profile.tsx:15,222` | `useUserCertifications/useCertifications/useExpiring/useExpired/useRenewCertification` (:11-17) | Renovação real (:214-219); compliance calculado (:227-231) | Botão "Agendar Renovação" (:149) dispara a mesma mutation de "Renovar Agora" — o texto promete agendamento que não existe |
| ChurnPredictionPanel | ✅ TOTAL | `src/pages/ManagerDashboard.tsx:20,126` | `useChurnPrediction()` (:28) → `churnPredictionService` | Predições, summary, error e refetch todos ligados (:219,223-227) | — |
| ComboHistory | ✅ TOTAL | `src/components/dashboard/DashboardRightColumn.tsx:4,104`; `src/pages/PersonalStats.tsx:13,148` | `useComboHistory(7)` (:20) | Preenche dias faltantes com 1.0x explicitamente (:38-63) — não é fake, é default documentado | — |
| ComboIndicator | ✅ TOTAL | `src/components/dashboard/DashboardRightColumn.tsx:3,96`; `src/components/dashboard/DashboardHeader.tsx:14,122` | `useTodayCombo()` + `comboService` (:7,8) | Callback de tier-up registrado/limpo (:26-29) | — |
| CommandPalette | ✅ TOTAL | `src/App.tsx:12,322` | Array estático de comandos (:104-146) + `useAuth`/`useTheme` | Os 2 comandos de ação apontavam para `data-search-trigger`/`data-notifications-trigger`, que não existiam em lugar nenhum — `?.click()` era no-op. Os atributos passaram a existir nos gatilhos: `GlobalSearch.tsx:297,307` e `NotificationCenter.tsx:307,320`, inclusive no gatilho clonado | — |
| CompetencyRadar | ✅ TOTAL | `src/pages/Profile.tsx:14,221` | `useCompetencies(targetUserId)` (:32,154) | Toggle radar/barras funcional (:214); gaps/strengths derivados (:176,177) | — |
| ConfirmDialog | 🟨 PARCIAL | `src/components/trails/TrailModuleEditor.tsx:24,365`; `src/pages/Duels.tsx:8,72` | Props puras | O componente é usado. Mas `useConfirm` (:121-157) tem **0 consumidores** (grep: única ocorrência é a própria definição) | Código morto: hook `useConfirm` + a Promise/`resolver` que nunca resolvem para ninguém |
| DailyQuests | ✅ TOTAL | `src/components/dashboard/DashboardLeftColumn.tsx:4` (via `DailyQuestsLazy`, export em `:240-241`) | `useAllMissions` + `useClaimMissionReward` + `useCurrentProfile` (:5-6) | Missões e claim reais. O rodapé agora mostra a sequência de `profiles.streak` e `completas/total` do dia — antes era `ACTIVE_OPS_STREAK: 7D` e `V4.0_DELTA` fixos (teste `sequenciaDasMissoesDiarias.test.tsx`) | — |
| DepartmentMissions | ✅ TOTAL | `src/components/dashboard/DashboardLeftColumn.tsx:3` (via `DepartmentMissionsLazy`, `:263-264`) | `useDepartmentMissions(deptId)` + `useDepartments` + `useClaimMissionReward` (:16,17) | Filtro por departamento realmente re-consulta (:120-122); claim real (:127-138) | Rodapé `SYSTEM_OPERATIONAL`/`V4.0.0_STABLE` (:255,257) é decorativo/fixo |
| DepartmentRankings | 🟨 PARCIAL | `src/components/dashboard/DashboardRightColumn.tsx:7,138` | `useDepartments` + `useProfiles` (:14,15) + `useAllRankings`/`useDepartmentRankings` (:17) | Ranking vem da RPC `get_department_rankings` (XP do período por equipe); `<Select>` de departamento e Tabs Semanal/Mensal agora chegam à consulta. Restam decorativos os 20 cards de `departmentMetrics` (:27-58): ícone + label sem valor | Painel de KPIs por área (`departmentMetrics`) ainda não mostra número nenhum; `metrics:{orders,rate,time}` continua zerado porque a RPC só expõe XP |
| ENPSSurveyWidget | ✅ TOTAL | `src/components/dashboard/DashboardRightColumn.tsx:15,89` | `useActiveSurveyForUser` + `useSubmitENPSResponse` (:16) | Submit real (:34-45); esconde-se sem survey ativa (:91) | — |
| ErrorBoundary | ✅ TOTAL | `src/components/PageWrapper.tsx:3,24`; `src/components/Providers.tsx:9,39` | N/A (class component) | Loga via `logger.error` (:30) | — |
| ExecutiveReportPreferenceToggle | ✅ TOTAL | `src/pages/Profile.tsx:24,236` | `useTypePreferences` + `useRBAC` (:2,8) | Gate por admin (:37); ambos os Switch ligados (:64,73) | — |
| FlashSalesBanner | ✅ TOTAL | `src/pages/Shop.tsx:6,119` | `useActivePromotions()` (:7,204) + `shopService.getDiscountedPrice` (:73) | O card mostra o preço promocional e o **servidor** cobra o mesmo: `purchase_shop_reward` recalcula `discount_coins`/`discount_percent` (`supabase/migrations/20261232000000_compra_da_loja_atomica.sql:89-95`) e o cliente nunca manda preço (`shopService.ts:216-222`) | — |
| FloatingActionButton | ✅ TOTAL | `src/pages/Duels.tsx:10,73` | Props `actions[]` | Só renderiza em mobile (:51); handlers e aria completos (:42,130-131) | — |
| GameNotificationPreferences | ✅ TOTAL | `src/pages/Profile.tsx:23,235` | `useTypePreferences` (:8,86) | 7 tipos × 3 canais, todos ligados a `setCell` (:134) | — |
| GlobalErrorBoundary | 🟨 PARCIAL | `src/App.tsx:23,309` | N/A | `onReset` é **callback vazio** com comentário `// Opcional: registrar o erro em algum serviço de telemetria` (:73-75) — diferente do `ErrorBoundary` irmão, que loga em `:30` | Sem telemetria: erros no boundary de topo não chegam ao `logger` |
| GlobalMessageProvider | ✅ TOTAL | `src/components/Providers.tsx:14,42`; `src/hooks/useAuth.tsx:6` | Context próprio | `Math.random()` (:31) é geração de id, uso legítimo; expõe `window.__GLOBAL_MESSAGE_SYSTEM__` (:41) consumido fora de hooks | — |
| GlobalSearch | ✅ TOTAL | `src/components/MobileDrawer.tsx:8,236`; `src/components/dashboard/DashboardHeader.tsx:12,200` | `usePublishedTrails/useQuests/useProfiles/useDepartments` + `useFuseSearch` (:11-16) | Busca real. As rotas legadas `ROTAS_LEGADAS` traduzem `/shop`→`/loja` e `/achievements`→`/conquistas` (`GlobalSearch.tsx:36`) e são aplicadas em `:153`, então nada cai em NotFound | — |
| GoalsWidget | ✅ TOTAL | `src/components/dashboard/DashboardLeftColumn.tsx:7,88` | `useGoals()` (:11,31) | Criação real (:48-57); mescla metas pessoais + empresa (:59) | Lista limitada a 5 (`:206`) sem link "ver todas" |
| HelpTooltip | ✅ TOTAL | `src/components/StatsGrid.tsx:15,214` | Props + dicionário estático `helpTexts` (:48-59) — legítimo (copy de UI) | Acessível (focus ring, `type="button"`) (:27-34) | — |
| InAppNotificationToggle | ✅ TOTAL | `src/pages/Profile.tsx:22,233` | `supabase.from("notification_preferences")` select (:28-32) e upsert (:49-51) | Rollback otimista em falha (:57) | — |
| IpAccessGuard | 🟦 SUGERIDO/INERTE | `src/components/Providers.tsx:10,45` | `invokeEdgeSafe('verify-ip')` (:38) — **mas nunca é alcançado** | `:29` `if (!isFunctionDeployed("verify-ip")) { setIsAllowed(true); return; }`. `edgeAvailability.ts:49-51`: allowlist vazia ⇒ `return false` para tudo. E `.env:25` é literalmente `VITE_DEPLOYED_EDGE_FUNCTIONS=` (vazio) ⇒ **o guard sempre libera sem verificar IP**. Import `supabase` (:6) nunca usado | Popular a allowlist e deployar `verify-ip`; hoje toda a UI de "Acesso Negado" (:95-144) é inalcançável |

## Achados graves

1. ~~**`IpAccessGuard` é um no-op de segurança em produção.**~~ — ✅ **RESOLVIDO** (ver banner de status no topo deste arquivo). `verify-ip` está no `Set` compilado da allowlist (`src/lib/edgeAvailability.ts`) confirmado no bundle publicado em produção; `IpAccessGuard.tsx`/`src/lib/ipAccess.ts` chamam a função normalmente. O *fail open* nos caminhos de erro (`ipAccess.ts`, `LIBERADO_POR_FALHA`) continua existindo por design — é decisão deliberada para indisponibilidade da edge não travar o acesso de ninguém, documentada no código, não um bug.

2. ~~**Desconto de Flash Sale exibido mas não cobrado.**~~ — ✅ **RESOLVIDO.** A compra inteira (preço, promoção ativa, estoque, débito e registro) hoje é decidida **dentro da transação do banco**, na RPC `purchase_shop_reward` (`supabase/migrations/20261232060001_resgate_idempotente_da_loja.sql:110-124`): ela busca a promoção ativa do reward e aplica `discount_coins`/`discount_percent` sobre `price_coins` antes de debitar. O cliente (`src/services/shopService.ts:220-224`) manda só `reward_id`/`quantity`/`request_id` — **preço nunca vem do front**. `FlashSalesBanner.tsx` não tem mais o parâmetro `discountedPrice` em `onPurchase` (assinatura é só `(rewardId: string) => void`); o valor mostrado na UI (`Shop.tsx:167-168`, mesmo `shopService.getDiscountedPrice`) é o mesmo que o servidor cobra.

3. ~~**Dado falso (`Math.random()`) alimentando o dashboard de produção.**~~ — ✅ **RESOLVIDO.** `useActivityHeatmapData` (`ActivityHeatmap.tsx`, final do arquivo) hoje busca `audit_logs` reais do usuário via Supabase (`gte("created_at", since)`, ordenado e agregado por dia) — zero `Math.random()` no arquivo. O hook roda dentro de `ActivityHeatmapWidget.tsx` (lazy, só quando o widget monta, não no topo do `DashboardRightColumn`). Corrigido de brinde o bug de precedência `map.get(k) || 0 > 0` (sem efeito prático, mas lido errado) e removido o import morto de `ActivityHeatmap` em `DashboardRightColumn.tsx` (a renderização real usa `ActivityHeatmapWidget`).

4. **`DepartmentRankings` — KPIs por área sem valor.** O ranking em si foi resolvido (RPC `get_department_rankings` sobre `economy_grants`, por equipe e por período); o que sobra é a faixa de `departmentMetrics` (`:27-58`), que renderiza ícone + label **sem nenhum número** (`:279-287`) e é derivada do nome do departamento por `includes()` (`:187-193`).

5. ~~**Rotas quebradas e comandos mortos na navegação.**~~ — ✅ **RESOLVIDO.** `GlobalSearch.tsx:36` já tem `ROTAS_LEGADAS = { "/shop": "/loja", "/achievements": "/conquistas" }` e os itens de menu (`:135-136`) usam diretamente `route: "/loja"`/`route: "/conquistas"` — não navega mais para rota inexistente. `CommandPalette.tsx:298,312` já declara e seta os atributos `data-search-trigger`/`data-notifications-trigger` nos elementos-alvo (`:308,320`); os `querySelector` (`:169-170`) encontram os nós normalmente.

Menores, mas reais:
- `Index.tsx:141` monta um segundo `<AchievementContainer>` alimentado por `useAchievements()` local (`:59`) cujo `showAchievement`/`triggerLevelUp` nunca são chamados em lugar nenhum — UI permanentemente vazia duplicando o Provider de `Providers.tsx:48`.
- **Dois sistemas de Level Up coexistem**: `AchievementSystem.tsx:200` (`LevelUpCelebration`, renderizado em `:372` via o container morto do `Index`) e `src/components/ui/level-up-celebration.tsx:21` (renderizado por `src/contexts/GamificationContext.tsx:130`). Só o segundo está no caminho vivo.
- ~~`AttendanceModule.tsx:45-46,122`: relógio grande sem `setInterval`, congela no timestamp do render.~~ — ✅ **CORRIGIDO.** `AttendanceModule.tsx` agora guarda o horário em `useState` e atualiza a cada segundo via `useEffect`/`setInterval` (linhas 49-53). Teste de regressão: `src/test/attendanceModuleRelogioVivo.test.tsx`.

- `GlobalErrorBoundary.tsx:73-75`: `onReset` vazio, sem telemetria (o `ErrorBoundary` irmão loga em `:30`).
- `ConfirmDialog.tsx:121-157`: hook `useConfirm` exportado com 0 consumidores.
- `AICoachDialog.tsx`: copiar/retry/expandir/abas e `aiCoachMessageSchema` declarados e nunca usados (cada símbolo aparece 1x no arquivo).
- ~~`ActivityHeatmap.tsx:99`: bug de precedência `map.get(k) || 0 > 0`~~ — ✅ **CORRIGIDO** (parênteses explícitos: `(map.get(k) || 0) > 0`).

## Componentes órfãos (⬛)

**Nenhum.** Os 40 componentes têm pelo menos um importador fora do próprio arquivo, verificado por grep em todo `src` (`.ts`/`.tsx`), incluindo os dois casos de re-export/lazy: `DailyQuests` é consumido como `DailyQuestsLazy` (`DailyQuests.tsx:238` → `dashboard/DashboardLeftColumn.tsx:4`) e `DepartmentMissions` como `DepartmentMissionsLazy` (`DepartmentMissions.tsx:263` → `dashboard/DashboardLeftColumn.tsx:3`).

Exports mortos **dentro** de arquivos vivos (não tornam o arquivo órfão, mas são código morto):
- `useConfirm` — `src/components/ConfirmDialog.tsx:121` — 0 consumidores.
- `SkeletonAchievementSystem` — `src/components/AchievementSystem.tsx:313` — 0 consumidores.
- `useActivityHeatmapData` — `src/components/ActivityHeatmap.tsx:281` — 1 consumidor, mas é gerador de mock em produção (ver Achado 3).

---

## Raiz B + navegação/social

# Auditoria de estado — Lote comproot-B

Escopo: 41 componentes na raiz de `src/components` (lista `lotes/comproot-B.txt`) + diretórios
`navigation/`, `sidebar/`, `theme/`, `search/`, `profile/`, `social/`, `notifications/`.

**63 arquivos lidos integralmente** (10.891 linhas). Todos os caminhos abaixo são relativos a
`/home/user/task-gifts-v2/`.

Método de "consumidores": `grep -rn "<Nome>" src` em todo o repo, descontando o próprio arquivo e
barrels. Verificado `lazy()` / `import()` dinâmico antes de declarar morto (`grep -rn "lazy(\|import("`
não retornou nenhum dos órfãos listados).

## Contagem

| Classificação | Qtd |
|---|---|
| ✅ IMPLEMENTADO_TOTAL | 43 |
| 🟨 IMPLEMENTADO_PARCIAL | 14 |
| 🟦 SUGERIDO_OU_INICIADO | 0 |
| ⬛ MORTO_OU_ABANDONADO | 6 |

---

## Tabela

| Componente | Classificação | Consumidores | Origem dos dados | Evidência arquivo:linha | O que falta |
|---|---|---|---|---|---|
| KeyboardShortcutsHelp | ✅ | `src/App.tsx:6`, `src/App.tsx:321` | hook `useKeyboardShortcuts` | `src/components/KeyboardShortcutsHelp.tsx:13` | — |
| KudosRanking | ✅ | `src/components/dashboard/DashboardRightColumn.tsx:9,156` | hooks `useRecentKudos(100)`, `useKudosBadges`, `useProfiles` | `src/components/KudosRanking.tsx:27-29` | Ranking "mensal" derivado de janela fixa de 100 kudos (`KudosRanking.tsx:27` + filtro `:32-35`) — subconta em times ativos |
| LanguageSelector | ✅ | `src/components/sidebar/SidebarFooter.tsx:5,26` | hook `useI18n` | `src/components/LanguageSelector.tsx:28` | — |
| LeagueCard | ✅ | `src/components/dashboard/DashboardRightColumn.tsx:12,68`; `src/pages/Leagues.tsx:7,68` | hook `useLeagues` (leagues/myLeague/leaderboard) | `src/components/LeagueCard.tsx:194` | O contador do ciclo é calculado (`tempoCiclo`), não mais o texto fixo `Cycle reset in 3D 14H` | — |
| LiveLeaderboard | 🟨 | `src/components/dashboard/DashboardRightColumn.tsx:8,147` | hook `useLeaderboard(10)` + `useAuth` | `src/components/LiveLeaderboard.tsx:29-30` | `trend` (↑/↓/=) não é tendência real: heurística sobre streak/quests — `LiveLeaderboard.tsx:33-37`. Badge "Realtime"/"ACTIVE" é decoração estática — `:169-183` |
| MobileDrawer | 🟨 | `src/components/MobileHeader.tsx:5,97`; `src/pages/Index.tsx:7,149` | `useCurrentProfile`, `useAuth` | `src/components/MobileDrawer.tsx:64-65` | Badges numéricos **hardcoded** fingindo contagem real: `badge: 3` em Quests (`:44`) e `badge: 2` em Loja (`:47`). Fórmula de XP não trata nível 1 (`:76` `xpForLevel(1)=100` ⇒ XP negativo), divergindo de `sidebar/SidebarUserStats.tsx:37-40` que corrige |
| MobileHeader | ✅ | `src/components/navigation/PageShell.tsx:6,85` | props + `useIsMobile` | `src/components/MobileHeader.tsx:104-116` | O sino mostra `BolinhaDeNaoLidas` (some com zero) e abre o `NotificationCenter` real; antes era ponto fixo que navegava para `/profile` | — |
| MobilePullToRefresh | ⬛ | **0 importadores** | hook `usePullToRefresh` | `src/components/MobilePullToRefresh.tsx:14`; `grep -rn "MobilePullToRefresh" src` → só o próprio arquivo | Substituído por `src/components/mobile/PullToRefresh`, usado em `navigation/PageShell.tsx:11,143` |
| MoodTrackerWidget | ✅ | `src/components/dashboard/DashboardRightColumn.tsx:14,82` | hook `useMoodTracker` + `services/moodTrackerService` | `src/components/MoodTrackerWidget.tsx:12` | — |
| MyDevelopmentPlanWidget | ✅ | `src/pages/Profile.tsx:28,225` | `useMyDevelopmentPlans`, `useDevelopmentPlan`, `useUpdatePlanAction` | `src/components/MyDevelopmentPlanWidget.tsx:44`, `:122-123` | — |
| MyNineBoxWidget | ✅ | `src/pages/Profile.tsx:27,224` | `useLatestNineBoxEvaluation(user.id)` | `src/components/MyNineBoxWidget.tsx:41` | — |
| NotificationCenter | ✅ | `src/components/dashboard/DashboardHeader.tsx:13,123,202` | `useNotifications` + mutations (mark/delete/clear) | `src/components/NotificationCenter.tsx:171-175` | — |
| OfflineIndicator | ✅ | `src/App.tsx:15,399` | hook `useOnlineStatus` | `src/components/OfflineIndicator.tsx:14` | ~~Banner offline nunca aparece; o import é dead code~~ **Revalidado 2026-12-13**: renderizado em `App.tsx:399`, coberto por `src/test/modoOfflineExplicito.test.tsx:52` e `regioesVivasRede.test.tsx:65` |
| PWAInstallPrompt | ✅ | `src/App.tsx:8`, renderizado em `src/App.tsx:199` | hook `usePWAInstall` + localStorage | `src/components/PWAInstallPrompt.tsx:14`, `:22-23` | — |
| ~~PageTransition (raiz)~~ | — | — | — | — | **Arquivo removido** em `b1e3f3b9e` (PR #378, "remove PageTransition duplicado (etapa 72)"); todo o app usa `src/components/navigation/PageTransition.tsx` (`App.tsx:10`) |
| PageWrapper | ✅ | `src/pages/Duels.tsx:11`, `AdminTelemetria.tsx:18`, `Attendance.tsx:5`, `PersonalStats.tsx:15`, `Announcements.tsx:3`, `Surveys.tsx:3`, `Achievements.tsx:10` | props + `usePerformanceTrack` | `src/components/PageWrapper.tsx:21` | `SectionWrapper` (`:44`) é usado só em `src/pages/Index.tsx:14,180-207` |
| PasswordStrengthIndicator | ✅ | `src/components/auth/AuthFormContent.tsx:6,183`; `src/pages/ResetPassword.tsx:16,277` | `lib/authValidations` (`getPasswordStrength`, `checkPasswordLeaked` — HIBP) | `src/components/PasswordStrengthIndicator.tsx:51,65` | — |
| PeerRecognition | 🟨 | `src/components/dashboard/DashboardLeftColumn.tsx:5,100` (via `PeerRecognitionLazy`) | `useKudosBadges`, `useRecentKudos`, `useGiveKudos`, `useProfiles`, `useFuseSearch` | `src/components/PeerRecognition.tsx:26-28`, `:96-97` | `import { Card... }` colocado **no fim do arquivo**, depois do uso — `PeerRecognition.tsx:133`. UI reduzida a `<input>` cru sem label/nome de badge (`:74-79`); imports mortos (`Send`, `Sparkles`, `X`, `AlertCircle`, `DialogHeader`, `DialogTitle`, `motion`, `AnimatePresence`) em `:1-6` |
| ProfileAvatarSection | ✅ | `src/pages/Profile.tsx:12,218` | hook `useAvatarItems(userId, level, streak)` | `src/components/ProfileAvatarSection.tsx:34` | — |
| ProfileKudosSection | ✅ | `src/pages/Profile.tsx:13,223` | `useKudosReceived`, `useKudosGiven`, `useKudosBadges`, `useKudosCount`, `useDeleteKudos`, `useProfiles` | `src/components/ProfileKudosSection.tsx:22-35` | Abas **Recebidos / Enviados** para o próprio perfil; nos enviados o autor apaga com `ConfirmDialog` (RLS já limita o DELETE a `from_user_id`) |
| Providers | ✅ | `src/App.tsx:20,308,333` | composição de providers | `src/components/Providers.tsx:37-67` | — |
| PulseSurveyWidget | ✅ | `src/components/dashboard/DashboardLeftColumn.tsx:9,91`; `src/pages/Surveys.tsx:2,23` | hook `usePulseSurveys` | `src/components/PulseSurveyWidget.tsx:17` | — |
| PushNotificationGlobalToggle | ✅ | `src/pages/Profile.tsx:18,234` | `supabase.from("notification_preferences")` — select `push_enabled` (:32-33) e upsert por `user_id` (:53-54) | `src/components/PushNotificationGlobalToggle.tsx:21,46` | — |
| PushNotificationHistory | ✅ | `src/pages/Profile.tsx:19,237` | hook `usePushHistory` + `services/pushHistoryService` | `src/components/PushNotificationHistory.tsx:41` | — |
| PushNotificationToggle | ✅ | `src/pages/Profile.tsx:17,233` | `usePushSubscription`, `usePushDevice` | `src/components/PushNotificationToggle.tsx:22,80` | — |
| RankingBadge | ✅ | `src/components/dashboard/DashboardHeader.tsx:15,252`; `src/pages/Profile.tsx:10,165`; `src/hooks/useUserRank.ts:4` (`getRankTier`) | props (`rank`) | `src/components/RankingBadge.tsx:89-96,116` | Export `RankingBadgeInline` (`:281`) tem **0 consumidores** |
| RewardsShop | ✅ | `src/components/dashboard/DashboardRightColumn.tsx:11,174` | `useShopRewards`, `useCurrentProfile` | `src/components/RewardsShop.tsx:51-52` | — |
| SEOHead | ✅ | 9 páginas (`LuckyWheelPage.tsx:11`, `Duels.tsx:13`, `Shop.tsx:18`, `ScratchCardPage.tsx:9`, `BoardTrailPage.tsx:11`, `LearningTrails.tsx:6`, `DepartmentWarPage.tsx:23`, `SocialFeed.tsx:46`, `SequenceProcedureAdminPage.tsx:28`, `Attendance.tsx:6`) | props + constantes | `src/components/SEOHead.tsx:44,62-138` | Os 5 helpers JSON-LD (`createOrganizationSchema` `:146`, `createBreadcrumbSchema` `:158`, `createArticleSchema` `:168`, `createFAQSchema` `:189`, `createProductSchema` `:201`) têm **0 consumidores** |
| SeasonalEventBanner | ✅ | `src/pages/Index.tsx:9,167` | hook `useActiveSeasonalEvents` | `src/components/SeasonalEventBanner.tsx:15-22` | Retorna `null` sem evento ativo; o texto é o slogan do evento em pt-BR (`:114-118`), sem número inventado | — |
| SectionErrorBoundary | ✅ | `src/components/bi/BITrainingTab.tsx:4`, `BIOKRsTab.tsx:6`, `BIOverviewTab.tsx:7`, `BIDepartmentsTab.tsx:6`, `src/pages/Profile.tsx`, `ManagerDashboard.tsx:128`, `PageWrapper.tsx:2` | props; log via `services/loggingService` | `src/components/SectionErrorBoundary.tsx:31-35` | HOC `withSectionErrorBoundary` (`:81`) com **0 consumidores** |
| SocialFeed (componente) | ✅ | `src/components/dashboard/DashboardLeftColumn.tsx:2,75` | `useSocialFeed`, `useCommentsCounts`, `useActivityReactions` | `src/components/SocialFeed.tsx:29,33-34` | — |
| SoundSettingsCard | ✅ | `src/pages/Profile.tsx:16,228` | `useSoundSettings` (context) + `useSoundEffects` | `src/components/SoundSettingsCard.tsx:22-32` | — |
| StaggeredContainer | 🟨 | `src/components/dashboard/DashboardLeftColumn.tsx:12,23`; `DashboardRightColumn.tsx:16,34` (só `StaggeredContainer` + `StaggeredItemLeft/Right`) | puro apresentacional | `src/components/StaggeredContainer.tsx:48,153,167` | `StaggeredItem` (`:77`) e `StaggeredGrid` (`:92`) exportados com **0 consumidores** |
| StatsGrid | ✅ | `src/pages/Index.tsx:9,183` (+ `QuickActions`) | `useCurrentProfile`, `useUserRank`, `useFirstTimeIndicator` | `src/components/StatsGrid.tsx:242-244` | `import` de Card no meio do arquivo (`:100`) |
| TeamCertificationsPanel | ✅ | `src/pages/ManagerDashboard.tsx:27,128` | `useTeamCertificationStatus`, `useMandatoryCertifications`, `useIssueCertification` (via diálogo) | `src/components/TeamCertificationsPanel.tsx` | Admin emite certificação pelo botão **Emitir certificação** (`certifications/EmitirCertificacaoDialog.tsx`) e pelo atalho "Emitir" de cada colaborador não conforme |
| TeamChallenges | 🟨 | `src/components/dashboard/DashboardLeftColumn.tsx:6,105` (via `TeamChallengesLazy`) | hook `useActiveDuels` | `src/components/TeamChallenges.tsx:16` | Nome mente sobre o conteúdo: renderiza **Duelos 1v1**, não desafios de equipe (`:27,42`). Convive com outro `TeamChallenges` em `src/components/ui/team-challenges.tsx:97`, renderizado no **mesmo** arquivo em `DashboardLeftColumn.tsx:19,113`. Imports mortos: `AnimatePresence`, `useState`, `useCallback`, `cn`, `Clock`, `Zap`, `ChevronRight`, `Flame`, `Plus`, `differenceInHours/Minutes` (`:1-11`) |
| ThemeToggle | ✅ | `src/components/MobileDrawer.tsx:6,275`; `src/components/dashboard/DashboardHeader.tsx:10,201` | hook `useTheme` | `src/components/ThemeToggle.tsx:12` | — |
| TrailDependencyTree | 🟨 | `src/pages/LearningTrails.tsx:21,241` | `usePublishedTrails`, `useUserEnrollments`, `useTrailPrerequisites` | `src/components/TrailDependencyTree.tsx:288-290` | `stats.standalone` é calculado (`:322-324`) e **nunca renderizado** (badges em `:458-467` não o usam). `TreeContent` montado 2× simultaneamente (dialog `:449` + card `:472`), duplicando a árvore em memória |
| TrailRecommendations | ✅ | `src/pages/LearningTrails.tsx:20,145` | edge function `trail-recommendations` via `invokeEdgeSafe` | `src/components/TrailRecommendations.tsx:54-57` | — |
| UndoToast | 🟨 | `src/pages/Duels.tsx:9` importa `showUndoToast` | `sonner` | `src/components/UndoToast.tsx:24` | Objeto `undoToasts` com 4 helpers (`:55-79`) tem **0 consumidores** |
| WeeklyChallengeCard | ✅ | `src/components/dashboard/DashboardRightColumn.tsx:2,75` | `useWeeklyChallenge`, `useAuth` | `src/components/WeeklyChallengeCard.tsx:16` | Barra de 5 pontos com 3 acesos é decorativa fixa (`:311-313`) |
| WeeklyPerformanceComparison | ✅ | `src/components/dashboard/DashboardRightColumn.tsx:5,122`; `src/pages/PersonalStats.tsx:12,149` | **`supabase.from`** direto: `audit_logs`, `kudos`, `user_combos`, `attendance_records` | `src/components/WeeklyPerformanceComparison.tsx:28,42,53,63,73,84` | — |
| navigation/index.ts | ✅ | `src/pages/AdminTelemetria.tsx:19`, `ExecutiveDashboard.tsx:22`, `SeasonalEventDetail.tsx:15`, `QuizAdmin.tsx:25`, `Feedback.tsx:12`, `ManagerDashboard.tsx:29`, `LuckyWheelPage.tsx:10`, `Duels.tsx:15`, `Shop.tsx:17`, `AuditLogs.tsx:7`, `ScratchCardPage.tsx:8`, `BoardTrailPage.tsx:10`, `LearningTrails.tsx:23` | barrel | `src/components/navigation/index.ts:1-6` | Reexporta `useCurrentRoute`, `routeConfig`, `groupLabels` (`:1`) que ninguém consome |
| navigation/TopLoadingBar | 🟨 | `src/App.tsx:1,319`; `navigation/PageShell.tsx:8,83` | **nenhuma** — timers locais | `src/components/navigation/TopLoadingBar.tsx:14-48` | Progresso **falso**: sobe por `setInterval` de 150 ms (`:30-38`) e "completa" por `setTimeout(300ms)` (`:42`) sem qualquer relação com carregamento real. O próprio código admite: `// This should ideally be triggered by actual content loading` — `:40-41`. Renderizado 2× em telas com PageShell (App `:319` + PageShell `:83`) |
| navigation/DesktopBackButton | ✅ | `navigation/PageShell.tsx:5,96` + 6 páginas | `useSmartBack`, `useHapticFeedback` | `src/components/navigation/DesktopBackButton.tsx:27-28` | — |
| navigation/PageTransition | ✅ | `src/App.tsx:4` (todas as rotas, `:218-...`); `navigation/PageShell.tsx:7,141` | `useLocation` | `src/components/navigation/PageTransition.tsx:13-15` | Sem tratamento de `prefers-reduced-motion` (existe na versão órfã da raiz) |
| navigation/PageShell | 🟨 | 13 páginas (`LuckyWheelPage.tsx:87`, `Duels.tsx:68`, `Shop.tsx:61`, `AuditLogs.tsx:47`, `ScratchCardPage.tsx:73`, `BoardTrailPage.tsx:91`, `LearningTrails.tsx`, …) | props + `useQueryClient`, `useHapticFeedback`, `useScrollRestoration` | `src/components/navigation/PageShell.tsx:61-79` | Badge fixo `Protocolo de Treinamento Elite` renderizado em **toda** página desktop, sem relação com o conteúdo — `PageShell.tsx:122-127` |
| navigation/GlobalBreadcrumbs | 🟨 | `navigation/PageShell.tsx:4,99`; `src/pages/Feedback.tsx:12` | **mapa hardcoded** de 40 rotas | `src/components/navigation/GlobalBreadcrumbs.tsx:45-96` | `routeConfig` é uma segunda fonte de verdade paralela às rotas de `src/App.tsx:218-...`; rota inexistente cai no fallback de segmento cru (`:182-195`). `useCurrentRoute` (`:261`), `routeConfig` e `groupLabels` (`:277`) exportados sem consumidor |
| navigation/MobileBackButton | ✅ | `navigation/index.ts:3`; `src/components/MobileHeader.tsx:6,54` | `useSmartBack`, `useHapticFeedback` | `src/components/navigation/MobileBackButton.tsx:22-23` | — |
| sidebar/index.ts | ✅ | `src/components/AppSidebar.tsx:11` | barrel | `src/components/sidebar/index.ts:1-4` | — |
| sidebar/SidebarLogo | ✅ | `src/components/AppSidebar.tsx:11,106` | hook `useOrganization` (name/tagline/logo_url) | `src/components/sidebar/SidebarLogo.tsx:11-14` | — |
| sidebar/SidebarFooter | ✅ | `src/components/AppSidebar.tsx:11,126` | navegação | `src/components/sidebar/SidebarFooter.tsx:14-15` | — |
| sidebar/SidebarNavGroup | ✅ | `src/components/AppSidebar.tsx:11,114` | props (`items`, `badge`) | `src/components/sidebar/SidebarNavGroup.tsx:22-28` | — |
| sidebar/SidebarUserStats | ✅ **Corrigido 2026-12-11 (PR #736)** | `src/components/AppSidebar.tsx:11,109` | hook `useCurrentProfile` | `src/components/sidebar/SidebarUserStats.tsx:14` | ~~`setPrevXP` congela após primeiro ganho de XP~~ — `setPrevXP(xp)` movido para o ramo `else` do `useEffect`; `prevXP` atualiza corretamente a cada ciclo. GRANT INSERT em `audit_logs` adicionado na mesma PR. |
| theme/ThemeInjector | ✅ | `src/components/Providers.tsx:16,51` | hook `useOrganization` (cores, favicon, name) | `src/components/theme/ThemeInjector.tsx:15,19-32` | — |
| search/SearchFilters | ✅ | `src/components/GlobalSearch.tsx:18,171`; `search/SearchResultsList.tsx:14` | props | `src/components/search/SearchFilters.tsx:59-70` | Atalhos `kbd` 1–4 são rótulos visuais (`:101-103`); o handler real vive em `GlobalSearch.tsx` |
| search/SearchResultsList | ✅ | `src/components/GlobalSearch.tsx:19,184` | props (resultados Fuse) | `src/components/search/SearchResultsList.tsx:64-78` | — |
| search/searchUtils | ✅ | `src/components/GlobalSearch.tsx:21-23,53,68,78,129` | `localStorage` (`global-search-history`) | `src/components/search/searchUtils.ts:9,12-38` | — |
| profile/ProfileAchievements | ✅ | `src/pages/Profile.tsx:30,220` | `useAllAchievements`, `useUserAchievements` | `src/components/profile/ProfileAchievements.tsx:38-39` | Exibe só as 18 primeiras conquistas (`:90`) enquanto o contador usa o total (`:61`) |
| profile/ProfileActivityTimeline | ✅ | `src/pages/Profile.tsx:40,301` | hook `useAuditLogsByUser(userId, 20)` | `src/components/profile/ProfileActivityTimeline.tsx:36` (consulta por usuário) e `:173-178` (botão) | ~~Consulta dos 10 logs globais + botão sem onClick~~ **revalidado 12/12/2026**: a consulta já é por usuário (`useAuditLogsByUser`, `enabled: !!userId` em `hooks/useAudit.ts:20-26`) e "Expandir log completo" navega para `/audit?usuario=<id>` (`App.tsx:271` protege a rota por admin; `AuditLogs.tsx:45` lê o parâmetro), visível só para admin |
| ~~social/ActivityItem~~ | ⬛ | removido em 2026-12-10: `src/pages/SocialFeed.tsx` já renderiza cada atividade inline com reações persistidas (`ActivityReactions`), comentários (`ActivityComments`), realce por `?highlight=kudos:<id>` e badge de XP — itens que o componente não tinha | props | — | Código superado, não órfão pendente |
| social/FeedFilters | ✅ | `src/pages/SocialFeed.tsx:54-59,146` | props | `src/components/social/FeedFilters.tsx:42` | ~~0 importadores~~ **Revalidado 2026-12-13**: a página importa o componente **e** `activityTypeConfig`/`periodConfig` do mesmo módulo (`SocialFeed.tsx:55-56`), sem reimplementação |
| social/FeedStatsBar | ✅ | `src/pages/SocialFeed.tsx:60,157` | props (`stats`) | `src/components/social/FeedStatsBar.tsx:22` | ~~0 importadores~~ **Revalidado 2026-12-13** |
| notifications/BulkChannelActions | ✅ | `src/components/CampaignNotificationPreferences.tsx:6,83`; `src/components/GameNotificationPreferences.tsx:6,112` | props | `src/components/notifications/BulkChannelActions.tsx:23-27` | — |

---

## Achados graves

1. ~~**`OfflineIndicator` é importado mas nunca renderizado.**~~ — ✅ **RESOLVIDO.** `src/App.tsx:399` já monta `<OfflineIndicator />` dentro de `Rotas()`, junto com `TopLoadingBar`, `CommandPalette` e os demais componentes globais. O comentário em `:380-391` do próprio arquivo explica a correção (fechar o `Suspense` em volta de `AnimatedRoutes` para esses componentes pararem de desmontar a cada rota).

2. ~~**`profile/ProfileActivityTimeline` mostra a timeline errada (quase sempre vazia).**~~ — ✅ **RESOLVIDO.** O componente hoje usa `useAuditLogsByUser(userId, 20)` (`ProfileActivityTimeline.tsx:36`) — busca já filtrada por usuário no servidor, não mais os 10 logs globais filtrados em memória. O comentário em `:34-35` do arquivo documenta a correção. O botão "Expandir log completo" (`:173-180`) tem `onClick` real, navegando para `/audit?usuario=...`.

3. ~~**`navigation/TopLoadingBar` é uma barra de progresso falsa, renderizada em duplicidade.**~~ — ✅ **RESOLVIDO.** A barra hoje mede progresso real via `useIsFetching`/`useIsMutating`/`queryClient.getQueryCache()` (`TopLoadingBar.tsx:21-35`), e só existe uma instância, montada em `App.tsx:398` (`PageShell.tsx` não monta mais nenhuma). O comentário em `:9-18` do próprio arquivo descreve a correção.

4. **`src/components/social/`** — `FeedFilters.tsx` e `FeedStatsBar.tsx` **são consumidos** por
   `src/pages/SocialFeed.tsx:54-60`, então o diretório não é órfão. `ActivityItem.tsx` foi removido em
   2026-12-10 por estar superado: a página monta cada item inline com reações persistidas, comentários e
   realce. `SocialFeed.tsx:55,66` ainda redeclara `activityTypeConfig`/`periodConfig`, hoje importados de
   `FeedFilters.tsx:13,24` — duplicação de constantes que não muda comportamento.

5. ~~**Dados fabricados apresentados como reais na UI.**~~ — ✅ **RESOLVIDO** (verificado item a item, 2026-12-11):
   - `MobileDrawer.tsx`: busca por `badge:` no arquivo não retorna nenhuma ocorrência — os contadores fixos (`badge: 3`/`badge: 2`) foram removidos do array de navegação.
   - `MobileHeader.tsx:100-108`: usa `<NotificationCenter />` real (notificações de verdade), não mais um ponto fixo desligado de `unreadCount`.
   - `LeagueCard.tsx:195`: `"Cycle reset in {tempoCiclo}"` — variável calculada, não mais o texto literal "3D 14H".
   - `navigation/PageShell.tsx`: busca por "Protocolo de Treinamento" não retorna nenhuma ocorrência — selo removido.
   - `SeasonalEventBanner.tsx:111`: ainda existe o texto fixo "Drops lendários detectados" ao lado do ícone de presente, mas é copy decorativa de um banner que já é 100% orientado a dado real (`event.title`, `event.description`, `event.xp_multiplier`, `event.banner_color`, prazo calculado via `differenceInDays`/`differenceInHours`) — não é mais uma métrica fabricada, é rótulo fixo de uma seção que sempre existe quando há evento ativo. Risco residual baixo; não é mais o "selo sempre ligado e desconectado do dado" descrito originalmente.

### Achados secundários relevantes

- **`src/components/PageTransition.tsx` (146 linhas) órfão e mais completo que o substituto em uso.**
  A versão viva (`src/components/navigation/PageTransition.tsx`, 36 linhas) não trata
  `prefers-reduced-motion` nem variantes mobile — recursos que existem no arquivo morto (`:47-52`,
  `:71-88`) e foram perdidos.
- ✅ **Resolvido**: só um `TeamChallenges` fica no dashboard — `@/components/TeamChallenges` (que lista
  Duelos 1v1). O `@/components/ui/team-challenges` saiu da tela e perdeu o array de exemplo.
- **Divergência no cálculo de XP por nível**: `src/components/MobileDrawer.tsx:76` produz XP negativo no
  nível 1; `src/components/sidebar/SidebarUserStats.tsx:37-40` corrige o mesmo cálculo. Duas fórmulas
  duplicadas, uma errada.
- **`SidebarUserStats` congela `prevXP`** (`:26-33`) — `setPrevXP` só roda no ramo em que o XP não mudou.
- **`GlobalBreadcrumbs.routeConfig`** (`:45-96`) é um mapa manual de 40 rotas paralelo às rotas reais de
  `src/App.tsx`, sujeito a drift silencioso.
- **`TrailDependencyTree` monta a árvore duas vezes** (dialog `:449` + card `:472`) e calcula
  `stats.standalone` (`:322-324`) que nunca é exibido.
- **Exports públicos sem nenhum consumidor** (código morto dentro de arquivos vivos):
  `RankingBadgeInline` (`RankingBadge.tsx:281`), `StaggeredItem`/`StaggeredGrid`
  (`StaggeredContainer.tsx:77,92`), `undoToasts` (`UndoToast.tsx:55`), `withSectionErrorBoundary`
  (`SectionErrorBoundary.tsx:81`), `useCurrentRoute`/`routeConfig`/`groupLabels`
  (`GlobalBreadcrumbs.tsx:261,277`) e os 5 helpers JSON-LD de `SEOHead.tsx:146,158,168,189,201`.
- **`PeerRecognition.tsx:133`**: declaração `import` no fim do arquivo, após todo o uso.

---

## Componentes órfãos (⬛)

| Arquivo | Linhas | Evidência de 0 importadores | Observação |
|---|---|---|---|
| `src/components/MobilePullToRefresh.tsx` | 60 | `grep -rn "MobilePullToRefresh" src` → só o próprio arquivo (`:7,14,19`) | Duplicado por `src/components/mobile/PullToRefresh`, usado em `navigation/PageShell.tsx:11,143` |
| `src/components/OfflineIndicator.tsx` | 115 | Único hit fora do arquivo é o import em `src/App.tsx:7`; **nenhum** `<OfflineIndicator />` no repo | Importado sem ser montado — funcionalidade offline inexistente |
| `src/components/PageTransition.tsx` | 146 | `grep -rn '"@/components/PageTransition"' src` → vazio; App e PageShell usam `navigation/PageTransition` | Versão superior (reduced-motion, mobile variants, focus mgmt) abandonada |
| ~~`src/components/social/ActivityItem.tsx`~~ | 113 | removido em 2026-12-10 (superado por `src/pages/SocialFeed.tsx`) | Reações/comentários/realce/XP vivem na página |
| `src/components/social/FeedFilters.tsx` | 114 | idem | Lógica reimplementada inline em `src/pages/SocialFeed.tsx:55,66` |
| `src/components/social/FeedStatsBar.tsx` | 40 | idem | — |

**Total morto medido: 564 linhas** (6 arquivos), sem contar os exports órfãos dentro de arquivos vivos.
Nenhum `lazy()` ou `import()` dinâmico referencia qualquer um deles
(`grep -rn "lazy(\|import(" src --include=*.ts --include=*.tsx` filtrado por esses nomes → 0 resultados).

---

## Admin e BI

# Auditoria de Estado — Núcleo ADMIN / BI
Repo: `/home/user/task-gifts-v2` · Escopo: `src/components/{admin,shop-admin,rbac,audit,webhooks,bi,executive,analytics}`
Data da medição: 2026-08-16 · Método: leitura direta de arquivo + grep de consumidores + rastreio da origem do dado até tabela/RPC/edge function.

**Arquivos no escopo: 77** (74 `.tsx` + 3 `index.ts`) — todos inspecionados.

Legenda: ✅ IMPLEMENTADO_TOTAL · 🟨 IMPLEMENTADO_PARCIAL · 🟦 SUGERIDO_OU_INICIADO · ⬛ MORTO_OU_ABANDONADO

---

## Tabela de componentes

| Componente | Classificação | Consumidores | Tabelas/RPC | Evidência arquivo:linha | O que falta |
|---|---|---|---|---|---|
| admin/AdminAlertsPanel.tsx | 🟨 | pages/AdminPanel.tsx | edge fn `admin-alerts` | `hooks/useAdminAlerts.ts:17` → `invokeEdgeSafe("admin-alerts")`; a função está **ACTIVE** no projeto (Management API, 2026-12-13) e na allowlist `.env.example:31` (`VITE_DEPLOYED_EDGE_FUNCTIONS=verify-ip,admin-alerts,...`) | Nada no código. **Verificado no bundle publicado em 2026-12-13**: o chunk `requestId-C3h2W5R-.js` traz a allowlist compilada com `admin-alerts` entre as 14 funções, então o 404 sintético de `lib/requestId.ts:131` não acontece para esta função — o painel chega à edge (ACTIVE) e só cai no ramo de erro `admin/AdminAlertsPanel.tsx:46-60` se a chamada falhar de fato. Risco residual: função nova fora da env continua invisível até o build (ver `VERIFIED_DEPLOYED` em `lib/edgeAvailability.ts`, que cobre `passkey-auth` e `ai-coach`). |
| admin/AdminChangeHistory.tsx | ✅ | pages/AdminPanel.tsx | `audit_logs` (+ `profiles` via useProfiles) | `admin/AdminChangeHistory.tsx:99-116` | — |
| admin/AdminMetricsDashboard.tsx | ✅ | pages/AdminPanel.tsx | `adminService.getAttendanceStats/getQuizActivity/getTrailEnrollments/getUserSignups`, `profiles`, `departments`, `team_members` | `admin/AdminMetricsDashboard.tsx:17-47`, cálculo real em `:58-112` | — |
| admin/AdminTabsList.tsx | ✅ | pages/AdminPanel.tsx | — (estático, é navegação) | `admin/AdminTabsList.tsx:8-31` | — |
| admin/AnnouncementPublisher.tsx | ✅ | pages/AdminPanel.tsx | `announcements` via useAnnouncements | criar persiste `:43-63`; `view_count` real `:242` | ~~Botões Editar/Excluir sem onClick~~ **Revalidado 12/12/2026**: `handleEdit` `:128` e `handleDelete` `:142`, ligados em `:371` e `:379` (o `:228`/`:231` da nota antiga nem era a barra de ações, era o formulário do diálogo) |
| admin/CelebrationManager.tsx | ✅ | pages/AdminPanel.tsx | `celebrations` via useCelebrations | `admin/CelebrationManager.tsx:46-52` (inserção) e `:239-250` (contadores) | ~~3 dos 4 contadores nunca saem de 0~~ **Revalidado 12/12/2026**: os quatro contadores iteram o enum real `birthday | work_anniversary | milestone | custom` e contam `celebrations.filter(c => c.celebration_type === type).length` — são zero porque não há celebração daquele tipo gravada, não porque a contagem esteja quebrada |
| admin/CreateApiKeyDialog.tsx | ✅ | pages/ApiKeysAdmin.tsx | `createApiKey` (apiKeysService) | `admin/CreateApiKeyDialog.tsx:41-59` | — |
| admin/DepartmentsManager.tsx | ✅ | pages/AdminPanel.tsx | `departments`, `team_members` | `admin/DepartmentsManager.tsx:60-90` (mutateAsync + try/catch reais) | — |
| admin/DevelopmentPlanManager.tsx | ✅ | pages/AdminPanel.tsx | `development_plans` | `admin/DevelopmentPlanManager.tsx:38-40`, delete `:146` | — |
| admin/ENPSDashboard.tsx | ✅ | pages/AdminPanel.tsx | `enps_surveys`, `engagement_snapshots`, RPC `generate_engagement_snapshot` | `admin/ENPSDashboard.tsx:64-68`; RPC em `services/enpsService.ts:251` | — |
| admin/ENPSTrendChart.tsx | ✅ | admin/ENPSDashboard.tsx:215 | `engagement_snapshots` | `admin/ENPSTrendChart.tsx:43-61` | ~~`<SelectItem value="">` e `Download` sem botão~~ **Revalidado 12/12/2026**: sentinela `todos` `:106,110` com tradução no `onValueChange` `:107` (nenhum `value=""` restante) e `Download` não é importado no arquivo (`grep Download` → 0) |
| feedback/FeedbackRequestForm.tsx | ✅ | pages/Feedback.tsx:89 (`Solicitar feedback`, só admin/manager) | `feedback_requests` via useFeedback360 | `feedback/FeedbackRequestForm.tsx:105` → `hooks/useFeedback360.ts:41` → `services/feedbackService.ts:350` | Valida ciclo/avaliador/avaliado antes do INSERT; a policy *Managers can create requests* restringe o INSERT a admin/manager. A relação oferecida é limitada pelo `cycle_type` do ciclo (`allowedRelationshipsForCycle:80`, aviso visual em `:201`) — autoavaliação se auto-alinha com o avaliador (`:84`, `:96`) — porque o banco valida os dois campos separadamente e nada impediria gravar avaliação de gestor num ciclo "Apenas Pares" |
| feedback/FeedbackSummaryCard.tsx | ✅ | pages/Feedback.tsx:155 | `feedback_requests` + `feedback_responses` via useFeedbackSummary | `feedback/FeedbackSummaryCard.tsx:23` → `hooks/useFeedback360.ts:132` → `services/feedbackService.ts:358` | Só respostas **não anônimas** entram (policy *Receivers can view non-anonymous feedback*) — o card diz isso ao usuário |
| admin/FeedbackCycleManager.tsx | 🟨 | pages/AdminPanel.tsx | `feedback_cycles` via useFeedback360 | criar persiste `hooks/useFeedback360.ts:30` → `services/feedbackService.ts:139` | `questions: []` fixo em `:48` (sem editor de perguntas); Editar `:226` e Excluir `:229` **sem onClick** |
| admin/GoalsManager.tsx | ✅ | pages/AdminPanel.tsx | `goal_templates` via useQuery/useMutation | `admin/GoalsManager.tsx:52-123` | ✅ Resolvido 2026-12-11 — CRUD real via Supabase. Ver Achado #1 |
| admin/IpWhitelistManager.tsx | 🟨 | pages/AdminPanel.tsx | `ip_whitelist`, `ip_access_logs` | CRUD real em `hooks/useIpWhitelist.ts:19-58` | Controle **não é aplicado** na config atual (Achado #3). A aba de logs é alimentada pela edge `verify-ip` (`supabase/functions/verify-ip/index.ts:77,122`), não pela UI |
| admin/IssuedCredentialDialog.tsx | ✅ | pages/ApiKeysAdmin.tsx | — (exibe credencial em memória) | `admin/IssuedCredentialDialog.tsx:25-36` | — |
| admin/LeaguesManager.tsx | ✅ | pages/AdminPanel.tsx | `leagues` via useLeagues | create/update/delete `:48-81` | — |
| admin/MoodAnalytics.tsx | ✅ | pages/AdminPanel.tsx | `mood_entries` (agregado via `teamStats`) | `admin/MoodAnalytics.tsx:24` usa `teamStats` = `getTeamMoodStats(undefined, 7)` | ✅ Resolvido 2026-12-11 — dado real de equipe. Ver Achado #2 |
| admin/NineBoxMatrix.tsx | ✅ | pages/AdminPanel.tsx | `nine_box_evaluations`, `team_members`, RPC `get_nine_box_distribution` | `admin/NineBoxMatrix.tsx:57-63` | Panorama "última avaliação por pessoa" (`useNineBoxDistribution`, admin-only) + seletor de período com valor sentinela `todos` (Radix não aceita `value=""`) |
| admin/OrganizationSettings.tsx | 🟨 | pages/AdminPanel.tsx | `organizations` (+ storage de assets) | save real `:72-99` → `organizationService.updateOrganization(:90)` | ~~Grava HSL (`:84-86 hexToHslString`) mas relê no `<input type="color">` (`:62`, `ColorField:28-32`) que exige `#rrggbb` → cores nunca reaparecem após salvar~~ **Corrigido em 2026-12-11** (ver item 452 abaixo): `toHexColor` (`src/utils/colorContrast.ts`) normaliza HSL/hex ao carregar (`OrganizationSettings.tsx:67-69`) e no botao "Reverter" (`:324-326`); teste `src/test/colorContrastRoundTrip.test.ts` |
| admin/PDIAlertsPanel.tsx | 🟨 | pages/AdminPanel.tsx, pages/ManagerDashboard.tsx | `development_plans`, `development_plan_actions`, `nine_box_evaluations`, `user_certifications` (`hooks/usePDIAlerts.ts:65,123,165,204`) | contadores reais `admin/PDIAlertsPanel.tsx:122-126` | Botão `ChevronRight` de cada alerta **sem onClick nem wrapper** — `admin/PDIAlertsPanel.tsx:101` (alerta não navega para lugar nenhum) |
| admin/PasswordResetApprovalPanel.tsx | ✅ | pages/AdminPanel.tsx | `passwordResetService.approveRequest/rejectRequest` | `admin/PasswordResetApprovalPanel.tsx:67-95` (com onError e checagem de `result.success`) | — |
| admin/PenaltyRulesManager.tsx | ✅ | pages/AdminPanel.tsx | `penalty_rules`, `task_penalties` | `admin/PenaltyRulesManager.tsx:56-68` (mutateAsync), toggle `:104-109` | `isLoading` desestruturado em `:21` e nunca usado |
| admin/PermissionsManager.tsx | ✅ | pages/PermissionsAdmin.tsx | `permissions`, `roles`, `role_permissions` | `admin/PermissionsManager.tsx:21-30` | Aba "Todas as permissões" salva **um par por vez** (`handleTogglePermission` é `async`, `await`a a mutation, desfaz o estado otimista e mostra `toast.error` na rejeição — `src/test/permissionsManagerToggleRevert.test.tsx`). É toggle imediato, então não há janela de lockout: cada clique mexe em um único par |
| admin/PositionsManager.tsx | ✅ | pages/AdminPanel.tsx | `positions`, `position_task_templates`, `user_positions` | `admin/PositionsManager.tsx:57-105` (mutateAsync) | — |
| admin/RolePermissionsManager.tsx | ✅ | pages/PermissionsAdmin.tsx | `role_permissions` via RPC `rbac_set_role_permissions` | Aba "Por papel": `handleSaveChanges` (`admin/RolePermissionsManager.tsx:232-249`) envia o conjunto final numa **única** chamada atômica (#758) | ~~Falso sucesso / Promise.all sobre mutate()~~ **obsoleto**: as mutations já eram `mutateAsync`, e desde o #758 o salvamento em lote deixou de ser N requisições independentes — ver Achado #4 |
| admin/SurveyCreator.tsx | 🟨 | pages/AdminPanel.tsx | `pulse_surveys`, `pulse_responses` | criar persiste `:59-66`; fechar `:83-89` | 3 perguntas **hardcoded** em `:53-57` sem editor; botão Ver resultados `:243` e Excluir `:263` **sem onClick** |
| admin/UsersManager.tsx | ✅ | pages/AdminPanel.tsx | `profiles`, `user_roles`, `team_members` (+ bulk) | `admin/UsersManager.tsx:108-143`, bulk `:267-270` | — |
| admin/departments/DepartmentDialogs.tsx | ✅ | admin/DepartmentsManager.tsx | — (apresentacional) | `admin/departments/DepartmentDialogs.tsx:41-51` | — |
| admin/departments/DepartmentMembersList.tsx | ✅ | admin/DepartmentsManager.tsx | — (apresentacional) | `admin/departments/DepartmentMembersList.tsx:37-70` | — |
| admin/enps/ENPSSubComponents.tsx | ✅ | admin/ENPSDashboard.tsx | `enps_surveys`, `enps_responses`, RPC `calculate_enps_score` (`services/enpsService.ts:92`) | criar `:80-88`; stats `:199`; status `SurveyCard` | — |
| admin/metrics/AdminMetricsCharts.tsx | ⬛ | **NENHUM** | — | `admin/metrics/AdminMetricsCharts.tsx:32` (grep global: zero importadores; sem `lazy()`) | Duplicata parcial de `metrics/MetricsCharts.tsx` — remover |
| admin/metrics/MetricsCharts.tsx | ✅ | admin/AdminMetricsDashboard.tsx:139 | — (apresentacional) | `admin/metrics/MetricsCharts.tsx:26-32` | — |
| admin/ninebox/BoxDetailView.tsx | ✅ | admin/NineBoxMatrix.tsx | `pdiGeneratorService.generatePDIFromNineBox`, `useUpdateNineBoxEvaluation` | `admin/ninebox/BoxDetailView.tsx:82-97` (PDI) e botão "Revisar" no card | Avaliação registrada pode ser revista (notas e observações) em `EditEvaluationDialog` |
| admin/ninebox/CreateEvaluationForm.tsx | ✅ | admin/NineBoxMatrix.tsx | `nine_box_evaluations` | `admin/ninebox/CreateEvaluationForm.tsx:40-49` (mutateAsync) | — |
| admin/ninebox/EditEvaluationDialog.tsx | ✅ | admin/ninebox/BoxDetailView.tsx | `nine_box_evaluations` (update) | `admin/ninebox/EditEvaluationDialog.tsx:35` (`mutate`) | Sliders de desempenho/potencial + observações; mostra o box de destino |
| admin/pdi/CreatePlanForm.tsx | ✅ | admin/DevelopmentPlanManager.tsx | `development_plans` | `admin/pdi/CreatePlanForm.tsx:32-38` | — |
| admin/pdi/PlanDetailView.tsx | ✅ | admin/DevelopmentPlanManager.tsx | `development_plans`, `development_plan_actions` | `admin/pdi/PlanDetailView.tsx:16-23,56-66` | — |
| admin/permissions/PermissionModuleAccordion.tsx | ✅ | `admin/RolePermissionsManager.tsx:8,390` | — | ~~zero importadores~~ **Corrigido/obsoleto (2026-12-11):** já tem um importador real — `RolePermissionsManager.tsx:8` importa e `:390` renderiza o componente; não é mais órfão nem reimplementado inline. | — |
| admin/positions/AssignmentsTab.tsx | ✅ | admin/PositionsManager.tsx | `user_positions` (via props) | `admin/positions/AssignmentsTab.tsx:31-36`, remove `:103` | — |
| admin/telemetry/TelemetryCharts.tsx | ✅ | pages/AdminTelemetria.tsx, test/telemetry.test.tsx | `query_telemetry` (via props da página) | `admin/telemetry/TelemetryCharts.tsx:30-86` | `SEVERITY_COLORS` (`:21-26`) declarado e nunca usado |
| admin/telemetry/TelemetryStatsCards.tsx | ✅ | pages/AdminTelemetria.tsx | idem (props) | `admin/telemetry/TelemetryStatsCards.tsx:12-18` | — |
| admin/telemetry/TelemetryTable.tsx | ✅ | `src/pages/AdminTelemetria.tsx:16,325` | — (props) | `admin/telemetry/TelemetryTable.tsx:13` | ~~Zero importadores~~ **Revalidado 2026-12-13**: a página importa e renderiza o componente; não há tabela inline |
| admin/telemetry/TopOffendersCard.tsx | ✅ | pages/AdminTelemetria.tsx | idem (props) | `admin/telemetry/TopOffendersCard.tsx:9-31` | — |
| admin/users/BulkActionsBar.tsx | ✅ | admin/UsersManager.tsx:187 | — (apresentacional) | `admin/users/BulkActionsBar.tsx:26-37` | — |
| admin/users/UserDialogs.tsx | ✅ | admin/users/index.ts → UsersManager | — (apresentacional) | `admin/users/UserDialogs.tsx:31-35`, handlers vêm do pai | — |
| admin/users/UserRow.tsx | ✅ | admin/UsersManager.tsx:228 | — (apresentacional) | `admin/users/UserRow.tsx:133-163` (todos os itens do menu com onClick) | — |
| admin/users/index.ts | ✅ | admin/UsersManager.tsx:26, UserRow.tsx:24 | — | `admin/users/index.ts:1-10` | — |
| shop-admin/PromotionFormDialog.tsx | ✅ | shop-admin/PromotionsManager.tsx | — (form) | `shop-admin/PromotionFormDialog.tsx:60-88` (tem `useEffect` de resync) | — |
| shop-admin/PromotionsManager.tsx | ✅ | pages/ShopAdmin.tsx | `shop_promotions`, `shop_rewards` | `shop-admin/PromotionsManager.tsx:50-83` | — |
| shop-admin/PurchaseGovernanceDialog.tsx | 🟨 | shop-admin/PurchasesManager.tsx:175 | RPC `review_purchase` (`services/purchaseGovernanceService.ts:106`), `purchase_approvals` (`:53`), edge `reward-approval-review` (`:83`) | decisão real `shop-admin/PurchaseGovernanceDialog.tsx:82-87` | Botão "Analisar com IA" (`:110-124`) depende da env `VITE_DEPLOYED_EDGE_FUNCTIONS` do build incluir `reward-approval-review` (está em `.env.example:31` e a função está **ACTIVE** na Management API em 2026-12-13). A decisão manual do diálogo funciona sem IA |
| shop-admin/PurchasesManager.tsx | ✅ | pages/ShopAdmin.tsx | `shop_purchases` (+ risk_level/risk_score reais da tabela) | `shop-admin/PurchasesManager.tsx:25,142-149` | — |
| shop-admin/RewardFormDialog.tsx | ✅ | shop-admin/RewardsManager.tsx | — (form) | `shop-admin/RewardFormDialog.tsx:57-70`; resync no `open` em `:64-73` | O diálogo é montado uma única vez em `RewardsManager.tsx:215` (sem `key`), então o `useState` só rodava na primeira montagem: "Editar" abria vazio e salvar sobrescrevia com os defaults. Corrigido com `useEffect` que recarrega nome, preço, estoque, categoria e raridade ao abrir; teste `src/test/rewardFormDialogEdicao181.test.tsx` (falha sem o fix) |
| shop-admin/RewardsManager.tsx | ✅ | pages/ShopAdmin.tsx | `shop_rewards` | `shop-admin/RewardsManager.tsx:47-74` | — |
| shop-admin/index.ts | ⬛ | **NENHUM** | — | `shop-admin/index.ts:1-5`; grep por `from "@/components/shop-admin"` = 0 (páginas importam os arquivos direto) | Barrel morto |
| rbac/AccessControl.tsx | ⬛ | **NENHUM** — só o barrel `rbac/index.ts` | `useRBAC` | `rbac/AccessControl.tsx:49-87`; grep `<AccessControl`/`<Require(Role\|Permission\|Admin\|Manager\|Level)>` em `src` = 0 (12/12/2026). A linha anterior citava `pages/RateLimitDashboard.tsx`, **arquivo que não existe** | Pronto (209 l) e coerente com `useRBAC`, mas sem ponto de uso: `ProtectedRoute` cobre rotas e nenhuma tela esconde botão por permissão. Decisão do dono: adotar como guarda de botão inline ou aposentar |
| rbac/PermissionMatrixTab.tsx | ✅ | rbac/RBACDashboard.tsx:36 | `rbacService.getRoles/getPermissions/getRolePermissionsMatrix` | `rbac/PermissionMatrixTab.tsx:8-24` | ~~Query N+1 (um fetch por role)~~ resolvido em 12/12/2026: `getRolePermissionsMatrix()` traz role x permissão em **uma** consulta |
| rbac/PermissionsTab.tsx | ✅ | rbac/RBACDashboard.tsx:35 | `permissions` | `rbac/PermissionsTab.tsx:10-13` | — |
| rbac/ProtectedRoute.tsx | ✅ | App.tsx, 4 páginas, tests/unit/access.test.tsx | `useAuth` + `useRBAC` | `rbac/ProtectedRoute.tsx:51-52,103-126` | — |
| rbac/RBACDashboard.tsx | ✅ | pages/AdminPanel.tsx:34 (via barrel) | — (composição) | `rbac/RBACDashboard.tsx:27-38` | — |
| rbac/RBACProvider.tsx | ✅ | **montado** em `components/Providers.tsx:17,123-138` | estado compartilhado de `useRBAC` (`hooks/useRBAC.ts:98,112`) | `rbac/RBACProvider.tsx`; `useRBACContext.ts:12` exige o provider | ~~nunca montado (ausente de `App.tsx`)~~ **Corrigido em 2026-12-12**: não está em `App.tsx`, está em `Providers.tsx`, que envolve a árvore — `useRBACContext` funciona e o estado não é refeito por componente |
| rbac/RolesTab.tsx | ✅ | rbac/RBACDashboard.tsx:34 | `roles`, `role_permissions` | `rbac/RolesTab.tsx:70-80` (mutations com onError) | — |
| rbac/UserRolesTab.tsx | ✅ | rbac/RBACDashboard.tsx:37 | `user_roles` | `rbac/UserRolesTab.tsx:27-37` | — |
| rbac/index.ts | 🟨 | pages/AdminPanel.tsx:34 | — | `rbac/index.ts:1-12` | Reexporta `RBACProvider`/`useRBACContext` que ninguém consome |
| audit/AuditFilters.tsx | ✅ | pages/AuditLogs.tsx | — (apresentacional, dados via props) | `audit/AuditFilters.tsx:45-49` | — |
| audit/AuditTable.tsx | ✅ | pages/AuditLogs.tsx | `audit_logs` (via props) | `audit/AuditTable.tsx:65-118` | Duplica `actionLabels` (`:12-22`) em vez de importar de `AuditFilters.tsx:43` |
| webhooks/BulkRotateDialog.tsx | ✅ | pages/WebhooksAdmin.tsx | RPC `bulk_rotate_webhook_secrets` | `webhooks/BulkRotateDialog.tsx:61-68` | Secret gerado no browser (`:23-27`) e trafegado como parâmetro de RPC |
| webhooks/EditWebhookDialog.tsx | ✅ | pages/WebhooksAdmin.tsx | `webhook_subscriptions`, RPCs `rotate_webhook_secret` / `promote_webhook_secret` | `webhooks/EditWebhookDialog.tsx:55-59,87-91,110-112` | idem observação do secret client-side |
| bi/BIChartComponents.tsx | ✅ | 4 tabs BI + pages/BIDashboard.tsx | — (apresentacional) | `bi/BIChartComponents.tsx:17-61` | O `trend` que ele renderiza (`:32-39`) recebe constantes do BIDashboard — ver Métricas fictícias |
| bi/BIDepartmentsTab.tsx | 🟨 | pages/BIDashboard.tsx:151 | RPC `get_department_metrics` (`services/executiveService.ts:70`) | `bi/BIDepartmentsTab.tsx:40` | Recebe `radarData` sintético (Achado #5); "XP Total" reconstruído com `dept.xpTotal * 1000` em `:162` depois de `Math.round(x/1000)` em `pages/BIDashboard.tsx:51` → perda de precisão |
| bi/BIOKRsTab.tsx | 🟨 | pages/BIDashboard.tsx:153 | RPC `get_executive_metrics` | `bi/BIOKRsTab.tsx:20` | Metas (70/95/95/50) são constantes em `pages/BIDashboard.tsx:60-63`; divisão por `okrData.length` sem guarda em `:79` |
| bi/BIOverviewTab.tsx | ✅ | pages/BIDashboard.tsx:150 | RPCs `get_monthly_trends`, `get_department_metrics` + `useWeeklyEngagement` | `bi/BIOverviewTab.tsx:31`; origem em `pages/BIDashboard.tsx:44-57` | — |
| bi/BITrainingTab.tsx | ✅ | pages/BIDashboard.tsx:152 | `useCompletionTrend`, RPC `get_executive_metrics` | `bi/BITrainingTab.tsx:29` | `?? 0`/`|| 0` mascaram ausência (`:70,77,84,91`): sem dado exibe "0" indistinguível de zero real |
| executive/ExecutiveMetricCard.tsx | ✅ | pages/ExecutiveDashboard.tsx | — (apresentacional) | `executive/ExecutiveMetricCard.tsx:68-84` — trata `null` como "Não disponível"/"Requer integração" (honesto) | Recebe valores fabricados do consumidor (Achado #5) |
| analytics/ActivityByTypeCard.tsx | ✅ | pages/RealTimeAnalytics.tsx:138 | `audit_logs` (`pages/RealTimeAnalytics.tsx:82-86`) | `analytics/ActivityByTypeCard.tsx:16-17` | `Math.max(...[])` = `-Infinity` se lista vazia (`:17`) |
| analytics/AnalyticsBottomSection.tsx | ⬛ | **NENHUM** | — | `analytics/AnalyticsBottomSection.tsx:25` (zero importadores; duplica `ActivityByTypeCard` + `MostActiveUsersCard`) | Remover |
| analytics/AnalyticsChartTabs.tsx | ✅ | pages/RealTimeAnalytics.tsx:135 | `audit_logs` (`:59-80`) | `analytics/AnalyticsChartTabs.tsx:32` | — |
| analytics/AnalyticsStatsCards.tsx | ✅ | pages/RealTimeAnalytics.tsx:134 | `audit_logs` (`:94-105`) | `analytics/AnalyticsStatsCards.tsx:17-24` | — |
| analytics/MostActiveUsersCard.tsx | ✅ | pages/RealTimeAnalytics.tsx:139 | `audit_logs` + `profiles` (`:88-92`) | `analytics/MostActiveUsersCard.tsx:20` | — |

### Contagem
| Classificação | Qtd |
|---|---|
| ✅ IMPLEMENTADO_TOTAL | 50 |
| 🟨 IMPLEMENTADO_PARCIAL | 20 |
| 🟦 SUGERIDO_OU_INICIADO | 1 |
| ⬛ MORTO_OU_ABANDONADO | 6 |
| **Total** | **77** |

---

## Métricas potencialmente fictícias

Todas verificadas linha a linha. Ordenadas por gravidade.

1. **Badges de tendência do BI ("+12%", "+18%", "+25%", "+8%") — CONSTANTES.**
   `pages/BIDashboard.tsx:128` `trend={12}`, `:136` `trend={18}`, `:137` `trend={25}`, `:138` `trend={8}`.
   Renderizados como variação percentual real em `bi/BIChartComponents.tsx:32-39`. Nunca mudam, não vêm de série temporal alguma.

2. ~~**Radar de Competências (BI → Departamentos) — fórmulas inventadas.**~~ ✅ **Resolvido (2026-12-11):** `pages/BIDashboard.tsx:129-143` hoje deriva `radarData` de `porColaborador`/`deptData` reais (pontualidade, score, quests/XP por colaborador normalizados pelo maior departamento), sem offsets mágicos.

3. ~~**"ROI Gamificação" (%) e "Custo Turnover Evitado" (R$) — dinheiro fabricado.**~~ ✅ **Resolvido (2026-12-11):** `pages/ExecutiveDashboard.tsx:34-39` (`calculateFinancialMetrics`) retorna `value: null` para os três, com comentário explicando que dependem de fonte financeira/RH inexistente no banco.

4. ~~**"Por Departamento" no Mood Analytics — array hardcoded.**~~ ✅ **Resolvido (2026-12-11):** `admin/MoodAnalytics.tsx` não tem mais `teamMoodData`; usa `teamStats` real de `getTeamMoodStats`.

5. ~~**"Participação: 78%" — literal.**~~ ✅ **Resolvido (2026-12-11):** string literal não existe mais no arquivo.

6. ~~**Distribuição de humor "da equipe" é o humor do próprio admin.**~~ ✅ **Resolvido (2026-12-11):** `admin/MoodAnalytics.tsx:24` consome `teamStats` (agregado multi-usuário), não mais `getMyMoodHistory`.

7. ~~**Contadores de Celebrações que nunca saem de zero.**~~ ✅ **Resolvido:** `admin/CelebrationManager.tsx:240` já itera `["birthday", "work_anniversary", "milestone", "custom"]` (enum real), com comentário (`:91-93`) documentando a correção.

8. **Metas ("Meta: 70/95/95/50/200/1200/50000/20/30/100") — todas constantes de código.**
   `pages/BIDashboard.tsx:60-63,129-131,139`; `pages/ExecutiveDashboard.tsx:40-42,46-64,162`. Não há tabela de metas; nenhum admin consegue alterá-las pela UI. O selo "✓ Atingida" (`executive/ExecutiveMetricCard.tsx:81`) é medido contra número hardcoded. **Ainda real** — os `target` continuam constantes no código (não é fabricação de dado, mas também não é configurável).

9. ~~**"Ano anterior: null%".**~~ ✅ **Resolvido (2026-12-11):** `pages/ExecutiveDashboard.tsx:139` agora usa `peopleMetrics.turnover.previousYear !== null ? ... : "Sem dados históricos"`.

10. ~~**Filtro de período do BI é decorativo.**~~ **BI corrigido; humor ainda real (2026-12-12).**
    `pages/BIDashboard.tsx:34-38` define `PERIODOS_TREND` (3m/6m/12m — o recorte que a fonte `get_monthly_trends` consegue entregar, porque agrega por mês) e `:104` fatia a série antes dos gráficos; o seletor mudou de 7d/30d/90d/12m para meses justamente para não prometer granularidade inexistente.
    **Continua real** em `admin/MoodAnalytics.tsx:25,67-75`: o `<Select>` grava `period` (`week`/`month`/`quarter`) mas o valor nunca é lido por consulta nenhuma — `useMoodTracker()` busca histórico fixo de 30 dias e equipe de 7 dias.

11. ~~**Botão "Exportar" do BI sem handler.**~~ **Corrigido**: `pages/BIDashboard.tsx:78-99` monta as seções (métricas, tendências, departamentos, OKRs) e chama `exportReport(...)` de `lib/exportReports` com `format: "csv"` e nome datado; `:100` confirma por toast. Nenhum `<Button>` do cabeçalho fica sem `onClick`.

12. **`|| 0` / `?? 0` mascarando ausência de dado (não é fraude, mas é indistinguível de zero real).**
    `bi/BITrainingTab.tsx:70,77,84,91,96`; `pages/BIDashboard.tsx:128-139`; `pages/ExecutiveDashboard.tsx:49-66`. Contraste: `executive/ExecutiveMetricCard.tsx:72-73` faz certo (`null` → "Não disponível").

> Nada de `Math.random()` em dado exibido. As três ocorrências (`pages/ExecutiveDashboard.tsx:133` e `:154`) estão apenas em larguras de `<Skeleton>` durante o loading — inofensivas.

---

## Achados graves

### #1 — ~~`GoalsManager` não persiste absolutamente nada, mas confirma sucesso~~
✅ **Resolvido (verificado em 2026-12-11).** `admin/GoalsManager.tsx` hoje importa `@tanstack/react-query` e `supabase` (`:26-27`) e faz CRUD real contra a tabela `goal_templates` (migration `supabase/migrations/20261123000000_create_goal_templates.sql`): `useQuery` (`:52-56`) busca os templates do banco, `upsertMutation` (`:64-81`) grava criação/edição, `deleteMutation` (`:101-104`) exclui com undo de 6s, `duplicateMutation` (`:120-123`) duplica — todas com `onSuccess`/`onError` tratados. Não há mais `useState(defaultTemplates)` nem templates hardcoded; a lista vazia mostra `EmptyState`. O achado original não reflete mais o código.

### #2 — ~~`MoodAnalytics` apresenta dado individual como dado de equipe, misturado com mock~~
✅ **Resolvido (verificado em 2026-12-11).** `admin/MoodAnalytics.tsx:24` hoje consome `teamStats` de `useMoodTracker()`, que vem de `moodTrackerService.getTeamMoodStats(undefined, 7)` — uma query real contra `mood_entries` agregada por múltiplos usuários. Não existe mais `teamMoodData` mockado, comentário `// Mock team data` nem "Participação 78%" literal no arquivo (os cards usam `teamStats.length > 0 ? ... : "—"`, `:158,209,213`). O achado original não reflete mais o código.

### #3 — ~~Whitelist de IPs: tela de segurança sem enforcement por configuração~~ — **RESOLVIDO (revalidado 2026-12-13)**
`admin/IpWhitelistManager.tsx` faz CRUD real em `ip_whitelist`. A aplicação da regra acontece em `src/components/IpAccessGuard.tsx` / `src/pages/Auth.tsx` chamando a edge function `verify-ip`. O curto-circuito existe (`IpAccessGuard.tsx:29-33`: `if (!isFunctionDeployed("verify-ip")) { setIsAllowed(true); return; }`), mas **a allowlist de produção não está vazia**: o bundle publicado (`assets/requestId-C3h2W5R-.js`) contém 16 nomes, com `verify-ip` incluído, e `.env.example:31` lista as mesmas 16. `.env` **não é rastreado** (`git ls-files --error-unmatch .env` não encontra; `.gitignore:30` = `.env`), então o `.env:25` vazio citado antes era o arquivo local de quem auditou, não a configuração de produção. O guard chama `verify-ip` e `ip_access_logs` (`supabase/functions/verify-ip/index.ts:64,109`) é escrito de verdade.

**Investigado (2026-12-11) — `checkIpWhitelisted`/`is_ip_whitelisted`: código morto confirmado, não é brecha.** `ipWhitelistService.checkIpWhitelisted` (`services/ipWhitelistService.ts:105-110`) chama a RPC `is_ip_whitelisted`, mas não tem **nenhum** chamador em `src/` além do próprio teste (`src/test/ipWhitelistService.test.ts:84`), e a RPC não é chamada por nenhuma edge function (grep em `supabase/functions/`) nem referenciada por policy RLS. A aplicação real do controle de IP é 100% server-side: `IpAccessGuard.tsx:20` → `verificarAcessoIp()` (`src/lib/ipAccess.ts:27-37`) → edge function `verify-ip` (`supabase/functions/verify-ip/index.ts`), que roda com `SUPABASE_SERVICE_ROLE_KEY`, consulta `ip_whitelist` direto (sem depender da RPC), resolve o IP real do cliente só por header confiável de proxy (`_shared/clientIp.ts`) e falha fechado em erro de contagem/consulta. `is_ip_whitelisted` é uma implementação paralela mais simples (sem log, sem fail-closed, sem checagem de confiança do IP) que ficou obsoleta quando `verify-ip` assumiu o enforcement — **não é uma brecha de segurança ativa**, é código morto superado, seguro de ignorar.

**Impacto revisado:** o controle de acesso por IP é uma checagem **server-side real** (edge function `verify-ip` com service role), não client-side/contornável. `IpAccessGuard` continua *fail open* quando a edge falha ou responde vazio (`src/lib/ipAccess.ts:45-56`, `LIBERADO_POR_FALHA`), mas agora com `logger.apiError` — é decisão de disponibilidade deliberada, não bug: a edge, quando responde, é a autoridade. Se a restrição por IP tiver de ser obrigatória, o ajuste é transformar esse ramo em fail-closed e medir o impacto em indisponibilidade da edge — ponto de negócio, não de código emergencial.

### #4 — ~~`RolePermissionsManager` reporta "Permissões atualizadas com sucesso!" sem esperar (nem verificar) a gravação~~
✅ **Resolvido (PR #758, 2026-12-12).**
- `hooks/usePermissions.ts:79-80` hoje expõe `assignPermission`/`removePermission` como `mutation.mutateAsync` (não mais `mutate`) — a Promise rejeita de verdade em erro.
- O defeito mais grave sobrevivia no caminho real: o botão Salvar montava um `Promise.all` de um `assignPermission`/`removePermission` **por par de permissão**, cada um numa requisição separada. Se uma falhasse no meio, o papel ficava com parte das permissões — podendo zerar todas — e o operador só via os toasts das chamadas que passaram. A RPC atômica `rbac_set_role_permissions` (criada no #740) não tinha chamador na UI.
- Corrigido no #758: `handleSaveChanges` (`admin/RolePermissionsManager.tsx:232-249`) envia o conjunto final em **uma** chamada a `rbac_set_role_permissions` (DELETE+INSERT numa transação SQL), invalida `["rbac-role-permissions", roleId]` e, em falha, mostra "Erro ao salvar permissões. Nada foi alterado." mantendo as alterações na tela. Regressão coberta por `src/test/rolePermissionsSalvamentoAtomico.test.tsx` (2 casos: uma única chamada com o conjunto final; erro não limpa as alterações nem anuncia sucesso).
- Confirmado em produção: o chunk publicado `rbacService-wcoFcH4R.js` contém `rbac_set_role_permissions` e o chunk `PermissionsAdmin-Cm68hLej.js` contém o texto do novo aviso.
- O "mesmo defeito, versão mais branda" citado em `admin/PermissionsManager.tsx:21-29` **era real**: `handleTogglePermission` chamava `assignPermission(...)`/`removePermission(...)` sem `await` e sem tratar erro, então o `Switch` "ligava" visualmente mesmo quando a mutation falhava (sem `onError` nas mutations, nenhum aviso aparecia). Corrigido: `handleTogglePermission` agora é `async`, aplica o estado otimista, `await`a a mutation e desfaz o estado + mostra `toast.error` em caso de rejeição; o `Switch` fica `disabled` durante o round-trip. Teste de regressão: `src/test/permissionsManagerToggleRevert.test.tsx`.
- Efeito colateral fechado junto: `usePermissions.ts` invalida `['role-permissions']`, chave que **nenhuma query usa** (o componente carrega via service, não via `useQuery`) — inutilização sem efeito, pega pelo teste `src/test/queryKeysInvalidacao.test.ts` sempre que escrita com aspas duplas; a única chave real de cache é `["rbac-role-permissions", roleId]` (`rbac/RolesTab.tsx:60`).

### #5 — ~~Dashboards C-Level publicam número financeiro fabricado como se fosse dado real~~
✅ **Resolvido (verificado em 2026-12-11).** `pages/ExecutiveDashboard.tsx:34-43` (`calculateFinancialMetrics`) hoje retorna `value: null` explicitamente para ROI, custo por contratação e turnover evitado, com comentário documentando que esses dados "dependem de dados financeiros e de RH que este banco não possui" e que o card mostra "Não disponível" sem a fonte. `turnover.previousYear` (`calculatePeopleMetrics`) também é `null`, não mais interpolado como string. `executive/ExecutiveMetricCard.tsx:68-84` já trata `null` corretamente ("Não disponível"/"Requer integração"). No BI, `pages/BIDashboard.tsx:129-143` (radar) e as séries de `trendsData`/`deptData` são derivadas de `useExecutiveMetrics()`/`useMonthlyTrends()`/`useDepartmentMetrics()` reais — não há mais radar sintético nem trends constantes. O achado original não reflete mais o código.

### Menções honrosas (não entram no top 5, mas quebram funcionalidade)
- ~~**Allowlist de edge functions vazia derruba features inteiras.**~~ **Revalidado em 2026-12-13 — não é bug de código, é config de build.** `.env.example:31` lista 16 funções, incluindo `admin-alerts` e `reward-approval-review`; a Management API confirma **22 funções ACTIVE** no projeto `eidsaqymojyuhprobfpn`, e as 6 que ficam fora da allowlist (`burn-rate-monitor`, `error-budget-monitor`, `dispatch-critical-alert`, `push-outbox-dispatcher`, `security-weekly-digest`, `webhook-health-monitor`) são jobs de cron — nenhuma delas é chamada por `src/` (grep = 0 invocações; só citações em comentários e no texto de `SecurityDigests.tsx:135`). **Conferido de novo no bundle publicado em 2026-12-12**: `assets/requestId-C3h2W5R-.js` embute `new Set("verify-ip,admin-alerts,ai-course-builder,churn-prediction,competency-alerts,detect-new-device,generate-quiz-questions,push-device-revoked,push-public-key,reward-approval-review,send-campaign-push,trail-recommendations,webhook-dispatcher,webhook-ping")` — `admin-alerts` (painel de alertas do admin) e `reward-approval-review` (botão "Analisar com IA") estão lá, então ambos funcionam em produção. O que resta é operacional: se a env `VITE_DEPLOYED_EDGE_FUNCTIONS` do Vercel ficar vazia ou omitir uma função, `invokeEdgeSafe` devolve 404 sintético e a UI cai no ramo de erro. Para `passkey-auth` e `ai-coach` isso já está blindado pelo piso compilado `VERIFIED_DEPLOYED` (`lib/edgeAvailability.ts:44`); as demais dependem da env.
- **Funções ACTIVE fora da allowlist (informativo, não é defeito):** os 6 jobs de cron acima rodam por `pg_cron`/scheduler e não aparecem em `src/` — manter fora da allowlist é o correto (não expõe botão morto).
- ~~**Recompensas de celebração descartadas.**~~ **Resolvido em 2026-12-11:** `CelebrationInsert` (`services/celebrationsService.ts`) ganhou `xp_reward?`/`coin_reward?` e `handleSubmit` (`admin/CelebrationManager.tsx`) passa `formData.xp_reward`/`formData.coin_reward` para `createCelebration`. Teste `src/test/celebrationManagerRewards.test.tsx` reprova sem o fix.
- ~~**Editar recompensa abre formulário vazio.**~~ **Resolvido em 2026-12-12:** `RewardFormDialog` ressincroniza o formulário no `open` (`:64-73`); sem isso "Editar" abria vazio e salvar sobrescrevia a recompensa. Teste `src/test/rewardFormDialogEdicao181.test.tsx` reprova sem o fix.
- ~~**6 botões de ação sem handler nenhum**~~. **Revalidado em 2026-12-08:** `AnnouncementPublisher` (`handleEdit`/`handleDelete`), `SurveyCreator` (`excluirPesquisa` + `ConfirmDialog`), `FeedbackCycleManager` (`handleEdit`/`handleDelete`) têm handler; `PDIAlertsPanel` **não tem nenhum botão** — o painel é só leitura com filtros.
- **`<SelectItem value="">` (Radix lança em runtime):** nenhum restante em `admin/enps/*` nem em `admin/ENPSTrendChart.tsx` (sentinela `todos` aplicada).
- ~~**Cores da organização não fazem round-trip.**~~ **Resolvido em 2026-12-11:** `src/utils/colorContrast.ts` ganhou `toHexColor(value, fallback)` (HSL triplo ou hex → hex); `OrganizationSettings.tsx` passa a usar essa normalização ao carregar `org.primary_color`/`secondary_color`/`accent_color` no `useEffect` e no botão "Reverter" — antes, reabrir a tela depois de salvar colocava a string HSL crua no `<input type="color">` (seletor ficava preto) e no preview (`style={{ backgroundColor }}`, cor sumia). Teste: `src/test/colorContrastRoundTrip.test.ts`.
- ~~**4 UIs concorrentes para a mesma coisa (permissões de role).**~~ **Revisado (2026-12-11):** não são 4 UIs concorrentes. `admin/PermissionsManager.tsx` e `admin/RolePermissionsManager.tsx` são duas abas intencionais da mesma página (`pages/PermissionsAdmin.tsx:144-163`, `TabsTrigger value="roles"` vs `value="all"` — "Por papel" vs "Todas as permissões"), não duplicação acidental. `admin/permissions/PermissionModuleAccordion.tsx` não é mais órfã (ver tabela acima) — é subcomponente de `RolePermissionsManager`, não uma 4ª UI. Resta só `rbac/RolesTab.tsx` como um sistema de papéis paralelo (`roles`/`role_permissions`) — **correção de veredito (2026-12-12)**: ele **está montado** em produção (`RBACDashboard.tsx:34` → `pages/AdminPanel.tsx:270` `TabsContent value="rbac"` → rota `/admin` em `App.tsx:307`), então a frase antiga "nunca montado em `App.tsx`" estava errada; o que existe é um segundo módulo de RBAC convivendo com `pages/PermissionsAdmin.tsx`. Tabelas com dado real: `roles`=5, `role_permissions`=85, `user_roles`=1. **Fechado nesta rodada (PR #795)**: os switches de permissão faziam `insert`/`delete` direto em `role_permissions` (defendido só pela policy) enquanto a RPC atômica `rbac_set_role_permissions` ficava sem chamador; agora cada toggle envia a lista final pela RPC (`RolesTab.tsx:70-76`), com regressão em `src/test/rolesTabRpcAtomica.test.tsx`. `UserRolesTab` já havia sido migrado para `rbac_set_user_roles` (`rbacService.ts:342`).

---

## Gamificação

# Auditoria — Núcleo de Gamificação (`src/components/`)

**Escopo:** boss/, prediction/, quiz/, luckywheel/, wager/, board/, auction/, cards/, war/, duels/, tournament/, memory/, scratchcard/, weekly/, achievements/, shop/
**Medição:** 81 arquivos (75 `.tsx` + 6 `index.ts`), **12.156 linhas** — todos lidos.
**Método:** leitura integral + grep de consumidores + cruzamento com contagem real de linhas do banco de produção.

---

## Tabela de classificação

| Feature/Componente | Classificação | Consumidores | Tabelas | Tem dado? | Evidência arquivo:linha | O que falta |
|---|---|---|---|---|---|---|
| **boss/BossBattleAdminDialog** (343 l) | 🟨 | `pages/BossBattlePage.tsx` (rota `/chefao`, `App.tsx:262`) | `boss_battles` via `useCreateBossBattle` | ❌ 0 linhas | `boss/BossBattleAdminDialog.tsx:71,127` | Nunca foi convocada uma batalha. Rota ausente do menu |
| **boss/BossExecutiveSummaryCard** (278 l) | 🟨 | `BossBattlePage.tsx` | `boss_battles`, `boss_win_rate_goals` | ❌ 0/0 | `boss/BossExecutiveSummaryCard.tsx:68,78` | KPIs, alertas e metas por depto. calculam sobre array vazio |
| **boss/BossWinRateGoalsCard** (277 l) | 🟨 | `BossBattlePage.tsx` | `boss_win_rate_goals` | ❌ 0 | `boss/BossWinRateGoalsCard.tsx:75-78` | `if (result.rows.length === 0) return null` → componente nunca renderiza |
| **boss/BossConsolidatedReportCard** (216 l) | 🟨 | `BossBattlePage.tsx` | `boss_battles` | ❌ 0 | `boss/BossConsolidatedReportCard.tsx:65,162` | Export CSV/PDF (jsPDF lazy) sem uma única batalha concluída |
| **boss/BossHistoryCard** (215 l) | 🟨 | `BossBattlePage.tsx` | `boss_battles` | ❌ 0 | `boss/BossHistoryCard.tsx:86` `if (totalConcluded === 0) return null` | Idem |
| **boss/BossDepartmentComparisonCard** (174 l) | 🟨 | `BossBattlePage.tsx` | `boss_battles` | ❌ 0 | `boss/BossDepartmentComparisonCard.tsx:91` `if (result.rows.length < 2) return null` | Idem |
| **boss/BossContributorsCard** (159 l) | 🟨 | `BossBattlePage.tsx` | `boss_battle_damage` via `useBossLeaderboard` | ❌ 0 | `boss/BossContributorsCard.tsx:91` | Ranking com polling ativo sobre tabela vazia |
| **boss/BossTrendChart** (108 l) | 🟨 | interno: `BossHistoryCard.tsx:21,157` | `boss_battles` | ❌ 0 | `boss/BossTrendChart.tsx:37` `if (active.length < 2) return null` | Idem |
| **boss/BossDamageSourcesCard** (80 l) | 🟨 | `BossBattlePage.tsx` | nenhuma (props) | ❌ (sem batalha, nunca montado) | `boss/BossDamageSourcesCard.tsx:43-44` | Puro display de regras |
| **prediction/PredictionMarketCard** (151 l) | 🟨 | `PredictionMarketsPage.tsx`, `campaigns/CampaignGoalBetPanel.tsx` | `prediction_markets`, `prediction_options` | ❌ 0/0 | `prediction/PredictionMarketCard.tsx:30-35,81` | Motor de odds com rake pronto, nenhum mercado criado |
| **prediction/GoalBetDialog** (334 l) | 🟨 | `PredictionAdminPage.tsx` | `prediction_markets` (RPC) + `sales_campaigns` | ❌ 0 | `prediction/GoalBetDialog.tsx:58,149` | Aposta de meta sobre campanhas — nunca usada |
| **prediction/CreateMarketDialog** (236 l) | 🟨 | `PredictionAdminPage.tsx` | `prediction_markets` | ❌ 0 | `prediction/CreateMarketDialog.tsx:47,73` | Validação espelhada do servidor, 0 mercados |
| **prediction/StakeDialog** (176 l) | 🟨 | `PredictionMarketsPage.tsx`, `CampaignGoalBetPanel.tsx` | `prediction_stakes` | ❌ 0 | `prediction/StakeDialog.tsx:49,81` | Dedupe key + preview de multiplicador, 0 aportes |
| **prediction/OracleLeaderboard** (167 l) | 🟨 | `PredictionMarketsPage.tsx` | `prediction_stakes` (agregado) | ❌ 0 | `prediction/OracleLeaderboard.tsx:98,146` | Ranking "supera o consenso" sem nenhum mercado apurado |
| **prediction/OddsHistoryChart** (162 l) | 🟨 | interno: `PredictionMarketCard.tsx:8,145` | `prediction_stakes` (buckets) | ❌ 0 | `prediction/OddsHistoryChart.tsx:54,87` | Replay determinístico de cotações, série vazia |
| **prediction/SettleMarketDialog** (134 l) | 🟨 | `PredictionAdminPage.tsx` | RPC settle + `useGoalBetSuggestion` | ❌ 0 | `prediction/SettleMarketDialog.tsx:28-33` | Apuração com sugestão automática, nunca executada |
| **prediction/GoalBetHistoryPanel** (132 l) | 🟨 | `PredictionMarketsPage.tsx` | `prediction_stakes` | ❌ 0 | `prediction/GoalBetHistoryPanel.tsx:40` `if (history.items.length === 0) return null` | ROI/CSV do apostador |
| **prediction/PredictionAdminRow** (101 l) | 🟨 | `PredictionAdminPage.tsx` | `prediction_admin_events` | ❌ 0 | `prediction/PredictionAdminRow.tsx:36,49` | Máquina de estados publish/lock/settle/void ociosa |
| **prediction/MyGoalBetPosition** (93 l) | 🟨 | `PredictionMarketsPage.tsx`, `CampaignGoalBetPanel.tsx` | `prediction_stakes` | ❌ 0 | `prediction/MyGoalBetPosition.tsx:20` `return null` | — |
| **prediction/PredictionOverviewCards** (92 l) | 🟨 | `PredictionAdminPage.tsx` | derivado de `prediction_markets` | ❌ 0 | `prediction/PredictionOverviewCards.tsx:23-50` | 4 KPIs sempre zerados |
| **prediction/GoalBetCountdownBadge** (61 l) | ✅ | interno: `PredictionMarketCard.tsx:9,59` | — | ✅ | `prediction/GoalBetCountdownBadge.tsx:29-33` | ~~`setInterval` de 30 s nunca disparado~~ — **Revalidado 2026-12-11**: `window.setInterval` chama `computeGoalBetCountdown(market)` a cada 30 s com limpeza no cleanup; `:36` é a guarda `if (countdown.urgency === "none") return null` (correto) |
| **prediction/PredictionWatchdogPanel** (57 l) | 🟨 | `PredictionAdminPage.tsx` | motor puro `predictionWatchdog` | ❌ 0 | `prediction/PredictionWatchdogPanel.tsx:25` `return null` | Vigilância de "moedas imobilizadas" sem moedas |
| **prediction/GoalBetSearchInput** (64 l) | 🟨 | `PredictionMarketsPage.tsx` | — | ❌ | `prediction/GoalBetSearchInput.tsx:16` | Busca sobre lista vazia |
| **prediction/GoalBetFilterBar** (56 l) | 🟨 | `PredictionMarketsPage.tsx` | — | ❌ | `prediction/GoalBetFilterBar.tsx:17` | Contadores sempre 0 |
| **prediction/GoalBetExposureAlert** (50 l) | 🟨 | `PredictionMarketsPage.tsx`, `StakeDialog.tsx:18,161` | — | ❌ | `prediction/GoalBetExposureAlert.tsx:18` `return null` | — |
| **quiz/MagicCardQuiz** (374 l) | ✅ | `pages/DailyQuiz.tsx:8,319` | `quiz_questions`, `quiz_options`, `quiz_answers` | ✅ 12/48/5 | `quiz/MagicCardQuiz.tsx:196,209` — correção server-side via `quizPlayService.gradeAnswer` | Uso mínimo (5 respostas totais) |
| **quiz/MillionaireQuiz** (158 l) | 🟨 | `DailyQuiz.tsx:9,331` | mesmas + `quiz_scores` | ⚠️ 1 score total | `quiz/MillionaireQuiz.tsx:64,80` | Escada de prêmio até 1.000.000 gravada como `score` no mesmo ranking do Magic (escalas incompatíveis) |
| **quiz/MillionaireHelpers** (157 l) | 🟨 | interno: `MillionaireQuiz.tsx:10` | RPC `getQuizLifeline` | ⚠️ | `quiz/MillionaireHelpers.tsx:12` `PRIZE_LADDER` hardcoded; `:94` `Math.random()` na frase do amigo | Prêmios não vêm de config. A escala não contamina mais o ranking (ver menção honrosa abaixo), mas continua sem tabela de configuração |
| **quiz/QuizDailyRanking** (210 l) | 🟨 | `DailyQuiz.tsx:10,310` | `quiz_scores` | ⚠️ 1 linha | `quiz/QuizDailyRanking.tsx:110,156` | Ranking de 1 jogador |
| **quiz/QuizCategoryStats** (216 l) | 🟨 | `pages/QuizAdmin.tsx` | `quiz_answers` agregado | ⚠️ 5 | `quiz/QuizCategoryStats.tsx:21,37,157` | Gráfico cai no empty-state |
| **quiz/HardestQuestionsRanking** (131 l) | 🟨 | `QuizAdmin.tsx` | `quiz_answers` | ❌ efetivo | `quiz/HardestQuestionsRanking.tsx:15,44` — exige mín. 3 respostas/pergunta; há 5 no total | Volume |
| **quiz/QuestionFormDialog** (180 l) | 🟨 | `QuizAdmin.tsx` | `quiz_questions`/`quiz_options` | ✅ 12 perguntas | **`quiz/QuestionFormDialog.tsx:165` `<SelectItem value="">`** | **BUG: Radix Select 2.2.5 lança exceção com value vazio** |
| **quiz/QuestionStatsInline** (59 l) | 🟨 | `QuizAdmin.tsx` | `quiz_answers` | ⚠️ 5 | `quiz/QuestionStatsInline.tsx:11,17` | Mostra "Sem respostas" na maioria |
| **quiz/AIQuestionGenerator** (281 l) | 🟦 | `QuizAdmin.tsx` | Edge Function `generate-quiz-questions` | ❓ sem evidência | `quiz/AIQuestionGenerator.tsx:52-55` | Não há como provar uso; grava em `quiz_questions` (12 linhas, origem indeterminada) |
| **luckywheel/LuckyWheel** (124 l) | ✅ | `pages/LuckyWheelPage.tsx` | `lucky_wheel_prizes` | ✅ 11 | `luckywheel/LuckyWheel.tsx:36,56` — sorteio 100 % server-side | — |
| **luckywheel/LuckyWheelHistory** (54 l) | 🟨 | `LuckyWheelPage.tsx` | `lucky_wheel_spins` | ⚠️ 2 giros | `luckywheel/LuckyWheelHistory.tsx:7,24` | Volume irrisório |
| **luckywheel/LuckyWheelAuditTrail** (179 l) | ✅ | `pages/LuckyWheelAdmin.tsx` | `lucky_wheel_prize_audit` | ✅ 11 | `luckywheel/LuckyWheelAuditTrail.tsx:92,95` | — |
| **luckywheel/LuckyWheelPayoutPanel** (261 l) | 🟨 | `LuckyWheelAdmin.tsx` | `lucky_wheel_spins` + prizes | ⚠️ 2 giros | `luckywheel/LuckyWheelPayoutPanel.tsx:101,244` (χ²) | Reconciliação estatística sobre n=2: χ² sem significado |
| **luckywheel/LuckyWheelPayoutTrend** (296 l) | 🟨 | `LuckyWheelAdmin.tsx` | snapshots diários (tabela **não consta** no inventário medido) | ❌/❓ | `luckywheel/LuckyWheelPayoutTrend.tsx:76,175` "Ainda sem snapshots no período" | Cron das 4 h precisa existir/rodar |
| **luckywheel/LuckyWheelWindowComparison** (444 l) | 🟨 | `LuckyWheelAdmin.tsx` | snapshots + budget/what-if (tabelas **não** no inventário) | ❌/❓ | `luckywheel/LuckyWheelWindowComparison.tsx:87,94` teste t de Welch; `:82` `loadBudget()` = localStorage | 444 l de inferência estatística sobre 2 giros; teto persistido em localStorage como fallback |
| **wager/WagerIntegrityCard** (387 l) | 🟨 | `pages/WagerQuestionAdminPage.tsx` | `wager_entries`, `wager_integrity_reviews` | ❌ 0/0 | `wager/WagerIntegrityCard.tsx:78-81,144` | Antifraude completo (triagem, notas, histórico de eventos, CSV) sem uma única aposta |
| **wager/WagerBulkImportDialog** (206 l) | 🟨 | `WagerQuestionAdminPage.tsx` | `wager_questions` | ❌ 0 | `wager/WagerBulkImportDialog.tsx:35,68` | Importador CSV com preview e detecção de conflito — nada importado |
| **wager/WagerMonthlyExposureCard** (174 l) | 🟨 | `WagerQuestionAdminPage.tsx` | `wager_questions` | ❌ 0 | `wager/WagerMonthlyExposureCard.tsx:89,141` "Nenhuma pergunta agendada" | Projeção de orçamento sem perguntas |
| **wager/WagerLeaderboardCard** (130 l) | 🟨 | `pages/DailyWagerPage.tsx` | `wager_entries` | ❌ 0 | `wager/WagerLeaderboardCard.tsx:37,75` | Ranking vazio permanente |
| **board/BoardTileRow** (199 l) | 🟨 | `pages/BoardTrailAdminPage.tsx` | `board_tiles` | ⚠️ 15 casas / 1 trilha | `board/BoardTileRow.tsx:38,29` (usa sentinela `__none__` — correto) | Editor OK; 1 trilha só |
| **board/BoardChallengeReport** (169 l) | 🟨 | `pages/BoardTrailPage.tsx`, `lib/boardStats.ts` | RPC `board_challenge_stats` | ⚠️ 3 movimentos | `board/BoardChallengeReport.tsx:48,117` | Calibração de dificuldade com amostra de 1 jogador |
| **board/BoardStuckPlayersPanel** (148 l) | 🟨 | `BoardTrailAdminPage.tsx` | `board_player_states` | ⚠️ 1 jogador | `board/BoardStuckPlayersPanel.tsx:38,42` | Desbloqueio em massa para 1 pessoa |
| **board/BoardChallengeDialog** (144 l) | 🟨 | `BoardTrailPage.tsx` | RPC resolve + `board_moves` | ⚠️ 3 moves | `board/BoardChallengeDialog.tsx:37,50` | Dedupe key correta; volume nulo |
| **board/BoardLeaderboard** (91 l) | 🟨 | `BoardTrailPage.tsx` | `board_player_states` | ⚠️ 1 | `board/BoardLeaderboard.tsx:23,41` | Ranking de 1 |
| **board/BoardPath** (91 l) | 🟨 | `BoardTrailPage.tsx` | `board_tiles` | ⚠️ 15 | `board/BoardPath.tsx:34` | — |
| **auction/AuctionAdminForm** (230 l) | ✅ | `pages/AuctionsAdmin.tsx` | `auctions` + `shop_rewards` | ✅ 3 leilões | `auction/AuctionAdminForm.tsx:53,81`; `:22-23` sentinela documentada | — |
| **auction/AuctionAdminTable** (155 l) | ✅ | `AuctionsAdmin.tsx` | `auctions` | ✅ 3 | `auction/AuctionAdminTable.tsx:43-45,81` | — |
| **auction/BidDialog** (130 l) | ✅ | `pages/AuctionsPage.tsx` | `auction_bids` | ✅ 9 lances | `auction/BidDialog.tsx:44,62` — dedupe key por abertura | — |
| **auction/AuctionCard** (90 l) | ✅ | `AuctionsPage.tsx` | `auctions`/`auction_bids` | ✅ | `auction/AuctionCard.tsx:23-28` | — |
| **auction/AuctionCountdown** (38 l) | ✅ | interno: `AuctionCard.tsx:6,46`, `AuctionAdminTable.tsx:18,99` | — | ✅ | `auction/AuctionCountdown.tsx:22` | — |
| **auction/AuctionAuditTrail** (111 l) | ✅ | `AuctionsAdmin.tsx` | `auction_admin_events` (**3 linhas**, medido 2026-12-15) | ✅ | `auction/AuctionAuditTrail.tsx:55,79` | **Verificado em 2026-12-15**: a tabela existe com `id`/`auction_id`/`actor_id`/`action`/`details` (jsonb)/`created_at`; as 3 linhas têm `action='settled'`, que está em `ACTION_LABEL`/`ACTION_VARIANT:13,22`, e `formatDetails:32` lê o `winning_bid` do `details`. Não é tabela inventada |
| **cards/PackList** (92 l) | ✅ | `pages/CardAlbumPage.tsx` | `card_packs`, `user_cards` | ✅ 6/14 | `cards/PackList.tsx:25,28` | — |
| **cards/CardTile** (61 l) | ✅ | `CardAlbumPage.tsx` | `card_definitions` | ✅ 12 | `cards/CardTile.tsx:22` | — |
| **cards/CollectionProgressBar** (36 l) | ✅ | `CardAlbumPage.tsx` | derivado de `user_cards` | ✅ 14 | `cards/CollectionProgressBar.tsx:9` | — |
| **cards/TradeInbox** (123 l) | 🟨 | `CardAlbumPage.tsx` | `card_trades` | ❌ 0 | `cards/TradeInbox.tsx:33,48` "Nenhuma proposta de troca" | Nunca houve troca; motor de revalidação atômica ocioso |
| **cards/SetRewardsPanel** (149 l) | 🟨 | `CardAlbumPage.tsx` | `card_set_claims` | ❌ 0 | `cards/SetRewardsPanel.tsx:27,45` | Marcos de coleção nunca resgatados |
| **war/DepartmentWarConfigDialog** (484 l) | ✅ | `pages/DepartmentWarPage.tsx` | `department_wars` | ✅ 1 guerra | `war/DepartmentWarConfigDialog.tsx:68,121`; `:38-46` presets de métrica hardcoded | Presets de métrica fixos em código |
| **war/WarLiveFeed** (110 l) | ✅ | `DepartmentWarPage.tsx` | `department_war_contributions` | ✅ 14 | `war/WarLiveFeed.tsx:20,22` | — |
| **war/WarLeadershipAlert** (81 l) | 🟨 | `DepartmentWarPage.tsx` | derivado (client-side watch) | ⚠️ 1 guerra | `war/WarLeadershipAlert.tsx:38,40` `return null` | Só narra com ≥2 deptos pontuando |
| **duels/DuelCard** (128 l) | 🟨 | `pages/Duels.tsx` | `direct_duels` | ⚠️ 1 duelo | `duels/DuelCard.tsx:18,25` | Um único duelo em produção |
| **duels/CreateDuelDialog** (71 l) | 🟨 | `Duels.tsx` | `direct_duels` | ⚠️ 1 | `duels/CreateDuelDialog.tsx:19,23` | Idem |
| **tournament/TournamentBracketView** (166 l) | ✅ | `pages/TournamentsPage.tsx` | `tournaments`, `tournament_matches`, `tournament_participants` | ✅ 2/3/4 | `tournament/TournamentBracketView.tsx:27,54` | Volume pequeno mas real |
| **memory/MemoryBoard** (70 l) | 🟨 | `pages/MemoryGamePage.tsx` | `memory_decks`, `memory_pairs` | ✅ 2/16 · sessões ⚠️1 | `memory/MemoryBoard.tsx:16` | 1 partida concluída |
| **memory/MemoryLeaderboard** (85 l) | 🟨 | `MemoryGamePage.tsx` | `memory_sessions` | ⚠️ 1 | `memory/MemoryLeaderboard.tsx:27,42` | Ranking de 1 |
| **scratchcard/ScratchSurface** (136 l) | ✅ | `pages/ScratchCardPage.tsx:11,115` | `scratch_cards`, `scratch_card_prizes` | ✅ 8/7 | `scratchcard/ScratchSurface.tsx:17` — prêmio já sorteado no servidor | — |
| ~~weekly/WeeklyMetricCards~~ | — | — | — | — | **Arquivo removido** em `242c3a2f6` (PR #589, "remover 5 componentes duplicados sem uso"); não é órfão pendente |
| **achievements/AchievementGrid** (227 l) | 🟨 | `pages/Achievements.tsx` | `achievements`, `user_achievements` | ✅ 15/13 | `achievements/AchievementGrid.tsx:229-230` `<button onClick={compartilhar} aria-label=...>` (revalidado em 2026-12-08); `:135` `.replace()` gera cor CSS inválida; ~~`:111` `bg-[#0A0C10]`~~ **Corrigido em 2026-12-12** (grep `0A0C10` em `src/` = zero) | ~~Bug de cor~~ cor resolvida; `:135` já usa `config.borderGlow` |
| **shop/RewardCard** (185 l) | 🟨 | `pages/Shop.tsx`, `stories/gamification/XPRewards.stories.tsx` | `shop_rewards` → `shop_purchases` | rewards ✅ 12 · **compras ✅ 1** (medido 2026-12-12) | `shop/RewardCard.tsx:162` `onPurchase`; `:42` `bg-[#0d0e14]` | Compra real registrada em 2026-11-20; `bg-[#…]` já corrigido para `bg-card` |
| **shop/PurchaseHistory** (146 l) | 🟨 | `Shop.tsx` | `shop_purchases` | ✅ 1 | `shop/PurchaseHistory.tsx:22,37` | Deixa de cair no empty-state com a primeira compra; `:39,:81` cor fixa já corrigida |
| **shop/__tests__/ProductGridLoading.test.tsx** (139 l) | ✅ | vitest | mocks | n/a | `shop/__tests__/ProductGridLoading.test.tsx:78` | ~~`expect(gridSkeletons.length).toBe(64)` — asserção com número mágico 8×8~~ **Corrigido em 2026-12-12 (PR #756)**: o teste passa a afirmar que existe skeleton, sem fixar a contagem interna |

---

## Features dormentes (código pronto, tabela vazia)

Ordenadas por linhas de código desperdiçadas.

| # | Feature | Linhas | Arquivos | Tabelas vazias | Rota |
|---|---|---:|---:|---|---|
| 1 | **Mercados de Previsão / Aposta de Meta** | **2.032** | 17 | `prediction_markets`, `prediction_options`, `prediction_stakes`, `prediction_admin_events` | `/previsoes`, `/previsoes/admin` (`App.tsx:246-247`) — **fora do menu** |
| 2 | **Batalha de Chefão** | **1.850** | 9 | `boss_battles`, `boss_battle_damage`, `boss_battle_rewards`, `boss_win_rate_goals` | `/chefao` (`App.tsx:262`) — **fora do menu** |
| 3 | **Pergunta do Dia / Wager** | **897** (+578 da página admin) | 4 | `wager_entries`, `wager_questions`, `wager_integrity_reviews` | `/pergunta-do-dia`, `/pergunta-do-dia/admin` (`App.tsx:255,259`) — **fora do menu** |
| 4 | **Analytics da Roleta** (payout/tendência/janelas) | **1.001** | 3 | snapshots + budget + what-if (tabelas **nem aparecem** no inventário do banco) | `/roleta/admin` |
| 5 | **Loja — ciclo de compra** | **331** | 2 | `shop_purchases`, `shop_promotions` | `/loja` (no menu) |
| 6 | **Trocas de cartas** | 123 | 1 | `card_trades` | `/album` |
| 7 | **Recompensas por coleção completa** | 149 | 1 | `card_set_claims` | `/album` |

**Total dormente medido: ≈ 6.383 das 12.156 linhas do escopo (52,5 %).**

Dormência "por baixo volume" (tabela com dado, mas 1 registro — pilotos que não viraram operação): board/ (1 jogador, 3 movimentos), memory/ (1 sessão), duels/ (1 duelo), quiz scores (1), luckywheel spins (2).

---

## Achados graves

### 1. ~~Três subsistemas inteiros são inalcançáveis pela navegação (≈4.779 linhas)~~ ✅ **Obsoleto, confirmado em 2026-12-11**
`/chefao`, `/previsoes` e `/pergunta-do-dia` hoje estão em `components/sidebar/menus.tsx` (categoria "Competição"), fonte única compartilhada por `AppSidebar.tsx` e `MobileDrawer.tsx:20,49` via `categoriasDoMenu`. Os 3 itens já aparecem no menu lateral e no drawer mobile — as referências antigas a `AppSidebar.tsx:14-86`/`MobileDrawer.tsx:27-53` ficaram desatualizadas depois que o menu foi centralizado em `menus.tsx`. Se as tabelas dessas features ainda estiverem em 0, não é mais por falta de caminho de descoberta.

### 2. ~~`quiz/QuestionFormDialog.tsx:165` — crash em runtime no único fluxo com conteúdo real~~ — ✅ **CORRIGIDO**
```tsx
<SelectItem value="">Todos</SelectItem>
```
Com `@radix-ui/react-select` ^2.2.5 (`package.json:37`) um `SelectItem` com `value=""` lança exceção ao montar o `SelectContent`. O formulário de criação/edição de perguntas — que alimenta a **única** feature de gamificação com conteúdo real (12 perguntas, 48 opções) — quebrava ao abrir o seletor de departamento. Corrigido com o mesmo padrão já usado em `auction/AuctionAdminForm.tsx:22-23` (`NO_REWARD = "none"`) e `board/BoardTileRow.tsx:29` (`NO_CHALLENGE = "__none__"`): `QuestionFormDialog.tsx` agora tem `const ALL_DEPARTMENTS = "__todos__"`, o `Select` usa `value={form.department_id || ALL_DEPARTMENTS}` e mapeia de volta para `""` no `onValueChange` — `form.department_id` continua `""` para "todos os departamentos" (contrato com `QuizAdmin.tsx:97` inalterado). Teste de regressão em `src/test/questionFormDialogDepartamento.test.tsx`. (Os casos fora do escopo — `admin/enps/ENPSSubComponents.tsx:114`, `admin/ENPSTrendChart.tsx:111` e `admin/NineBoxMatrix.tsx:120` — já foram corrigidos com o valor sentinela `todos`.)

### 3. ~~`shop_purchases = 0` — a economia de moedas não tem ralo~~ ✅ **Obsoleto, confirmado em 2026-12-11**
`shop/RewardCard.tsx:217` (`onPurchase={reward => onPurchase(reward)}`) está totalmente conectado: `pages/Shop.tsx:234-260` (`handlePurchase`/`confirmPurchase`) abre um diálogo de confirmação e dispara `purchaseMutation`, que chama `shopService.purchaseReward` (`src/services/shopService.ts:208-233`) — uma transação real via RPC `purchase_shop_reward` (migration `20261232000000`) com idempotência por `request_id`, preço/estoque decididos no banco (nunca pelo cliente) e inserção em `shop_purchases`. O caminho de resgate existe e persiste. **Confirmado por medição em 2026-12-12: `shop_purchases` = 1 linha (2026-11-20)** — não é mais hipótese.

### 4. Antifraude e reconciliação estatística construídos sobre amostra inexistente
- `wager/WagerIntegrityCard.tsx` — 387 linhas de triagem de anomalias (filtros por desfecho, notas persistidas, histórico de eventos, export CSV auditável) apontando para `wager_entries` = **0**.
- `luckywheel/LuckyWheelWindowComparison.tsx` — 444 linhas de teste t de Welch com beta incompleta exata (`:94`), simulação what-if e auditoria de teto, sobre **2 giros** registrados.
- `luckywheel/LuckyWheelPayoutPanel.tsx:244` — χ² por setor com n=2.

É esforço de engenharia de nível estatístico aplicado a zero sinal. ~~Pior: `LuckyWheelWindowComparison.tsx:82` usa `loadBudget()` (localStorage) como fonte de verdade de fallback para o teto de moedas por giro~~ ✅ **CORRIGIDO (verificado em 2026-12-13)**: o teto é lido do servidor por `fetchRemoteBudget()` (`lib/luckyWheelBudget.ts:47-60`, tabela `lucky_wheel_settings.coins_per_spin_budget` — a mesma consumida pela rotina SQL `raise_lucky_wheel_window_alerts`), chamado em `LuckyWheelWindowComparison.tsx:154`; o `localStorage` virou apenas cache otimista para leitura offline. O que permanece é o esforço estatístico sobre amostra pequena (dívida de escopo, não defeito).

### 5. `achievements/AchievementGrid.tsx` — botão morto e cor CSS inválida na feature mais usada
Com 15 conquistas e 13 desbloqueios, é uma das poucas features com uso real — e tem dois defeitos visíveis:
- **`:212-214`** — ~~`<button>` envolvendo `<Share2 />` sem `onClick`, sem `aria-label`~~. **Resgatado em 2026-12-08**: `:229-230` tem `onClick={compartilhar}` e `aria-label` por conquista; o estado `compartilhada` troca o ícone por `CheckCircle2`.
- **`:132-137`** — ~~`config.color.replace('text-', 'rgba(').replace('-400', ',0.4)')` produz strings como `rgba(slate,0.4)` / `rgba(cyan,0.4)`, que não são cores CSS válidas~~. **Corrigido em 2026-12-12:** `rarityConfig` ganhou o campo `borderGlow` com valor `rgba()`/`hsl()` já pronto por raridade (`common`/`rare`/`epic` em rgb literal, `legendary` em `hsl(var(--warning) / 0.4)`); o `animate` de `borderColor` (`:150`) usa `config.borderGlow` direto, sem derivar de `config.color` (que nem tinha `-400` para `legendary`, então a troca por texto já quebrava nesse caso antes mesmo do bug de cor inválida).
- **`:111`** ~~`bg-[#0A0C10]` fixo (mesmo padrão em `shop/RewardCard.tsx:42` e `shop/PurchaseHistory.tsx:39,81`) — quebra o tema claro nessas telas~~. **Corrigido em 2026-12-12 (só neste arquivo):** trocado por `bg-card`, o token temático já usado em dezenas de outros componentes do projeto. ~~`shop/RewardCard.tsx:42` e `shop/PurchaseHistory.tsx:39,81` continuam com o mesmo defeito~~ — **Corrigidos também em 2026-12-12**: `grep -rn "bg-\[#\|0d0e14\|0A0C10" src/components/shop src/components/achievements` retorna **zero** ocorrências; a dívida de cor fixa nesses quatro arquivos está zerada.

### Menções honrosas (bugs de economia, não de crash)
- ~~**`pages/DailyQuiz.tsx:98`** — `streak_bonus: score - (correctAnswers * 100)` assume 100 pontos por pergunta~~ ✅ **CORRIGIDO**: `DailyQuiz.tsx:102` recebe `totalPoints` do quiz e grava `streak_bonus: Math.max(0, score - totalPoints)`, com clamp que elimina bônus negativo quando há pontuação arbitrária por pergunta.
- ~~**`quiz/MillionaireHelpers.tsx:12`** — `PRIZE_LADDER` até 1.000.000 poluindo o `total_score` do ranking diário~~ ✅ **CORRIGIDO**: `quizService.getDailyRanking` filtra por tipo (`quizTypes` padrão `['magic_cards']`, `src/services/quizService.ts:74-83`), com comentário explicando que a escala de prêmios do Show do Milhão é incompatível com a de Magic Cards. O prêmio continua sendo gravado (histórico do jogador), mas não entra no ranking compartilhado.
- ~~**`pages/DailyQuiz.tsx:71-74,102,116`** — `completedToday` é estado React local~~ ✅ **CORRIGIDO**: `completedToday` (`DailyQuiz.tsx:73-76`) agora deriva de `useUserTodayScores()` (`quiz_scores` do dia), então "✓ Concluído hoje" resiste ao reload.
- ~~**`shop/__tests__/ProductGridLoading.test.tsx:78`** — `expect(gridSkeletons.length).toBe(64)` com comentário "8 cards * 8 animated elements each": teste acoplado à estrutura interna do skeleton.~~ ✅ **Corrigido em 2026-12-12 (PR #756)** — o teste volta a medir só a presença do skeleton.

---

## RH e Gestão

# Auditoria de estado — Núcleo RH / Gestão de Pessoas (`src/components/`)

**Escopo medido:** 88 arquivos / 13.302 linhas em `engagement/ campaigns/ manager/ trails/ lms/ onboarding/ checkins/ goals/ succession/ positions/ certifications/ attendance/ quest-builder/ sequence/ copilot/ dashboard/ stats/ push/`. Todos lidos integralmente.

**Método:** grep de consumidores em todo `src/`, leitura de `services/*` para mapear tabela/RPC, cruzamento com a contagem de linhas do banco de produção fornecida. Regra de ouro aplicada: código completo + tabela vazia = 🟨, nunca ✅.

| Feature/Componente | Classificação | Consumidores | Tabelas / RPC | Tem dado? | Evidência arquivo:linha | O que falta |
|---|---|---|---|---|---|---|
| **ENGAGEMENT** |
| Pesquisa contínua (widget de coleta) | 🟨 | `pages/ContinuousEngagement.tsx` | `get_active_engagement_cycle`, `submit_engagement_answer` → `engagement_cycles`(1), `engagement_question_assignments`(24), `engagement_answers`(**0**) | Parcial — ciclo e 24 perguntas atribuídas, **zero respostas** | `engagement/ContinuousSurveyWidget.tsx:20-99`; `services/continuousEngagementService.ts` rpc `submit_engagement_answer` | **Diagnosticado em 2026-12-12**: o `catch {}` de `ContinuousSurveyWidget.tsx:95-97` foi absolvido (`hooks/useContinuousEngagement.ts:44-47` faz `toast.error` + `services/continuousEngagementService.ts:140-143` loga antes de relançar). A RPC `submit_engagement_answer` foi executada em produção dentro de transação com `ROLLBACK` (`set_config('request.jwt.claims', {"sub":"69cd2b25-…","role":"authenticated"})`) e **retornou o uuid da resposta** (`27966fbd-…`) — a escrita funcionava e nada foi gravado. `engagement_answers = 0` é **ausência de uso** (os 24 assignments de 2026-08-07 seguem `answered_at IS NULL`), não falha de RPC/RLS. Falta apenas o usuário abrir `/engajamento` |
| AnswerInput (7 formatos: slider/stars/emoji/cards/bool/%/texto) | 🟨 | `ContinuousSurveyWidget.tsx:143` | via `engagement_answers`(0) | Não | `engagement/AnswerInput.tsx:20-39` | Nada no código; falta uso real |
| PillarHeatmap | 🟨 | `pages/ClimateDiagnostics.tsx:44` | rpc `get_engagement_pillar_scores` → `engagement_answers`(0) | Não | `engagement/diagnostics/PillarHeatmap.tsx:15-45`; migration `20260726160221…sql:24-47` | Depende de respostas + ≥5 respondentes |
| FactorRanking + "Gerar plano" | 🟨 | `pages/ClimateDiagnostics.tsx:41` | rpc `get_engagement_factor_scores` → `engagement_factors`(0), `engagement_answers`(0) | Não | `engagement/diagnostics/FactorRanking.tsx:74-116` | `engagement_factors` sem seed → ranking sempre vazio |
| NpsCards (eNPS/LNPS) | 🟨 | `pages/ClimateDiagnostics.tsx:42` | rpc `get_engagement_nps` | Não (`enps_surveys`=0, `enps_responses`=0) | `engagement/diagnostics/NpsCards.tsx:25-58` | Nenhuma pesquisa eNPS aplicada |
| NpsHistoryChart | 🟨 | `pages/ClimateDiagnostics.tsx:43` | rpc `get_engagement_nps_history` | Não | `engagement/diagnostics/NpsHistoryChart.tsx:53-78` (empty state pronto) | Série histórica nunca terá ponto sem respostas |
| BenchmarkComparison (mercado) | 🟨 | `pages/ClimateDiagnostics.tsx:34` | rpc `get_engagement_pillar_benchmark` → `climate_benchmarks`(**0**) | Não | `engagement/diagnostics/BenchmarkComparison.tsx:97-111` | Tabela de benchmark de mercado **nunca populada** — o seletor setor/porte não tem base alguma |
| CorrelationInsights | 🟨 | `pages/ClimateDiagnostics.tsx:40` | rpc `get_engagement_pillar_correlations` | Não | `engagement/diagnostics/CorrelationInsights.tsx:14-17` (`if top.length===0 return null`) | Componente some silenciosamente hoje |
| AutoInsights (motor de insights) | 🟨 | `pages/ClimateDiagnostics.tsx:32` | puro, sobre `overview/pillars/factors/benchmark/nps` (todos vazios) | Não | `engagement/diagnostics/AutoInsights.tsx:93-98` | Motor completo alimentado por zeros |
| AnonymityGuardNotice | 🟨 | `ClimateDiagnostics.tsx:31`, `Nr1Risks.tsx` | `MIN_RESPONDENTS = 5` | — | `services/engagementDiagnosticsService.ts:12`; `engagement/diagnostics/AnonymityGuardNotice.tsx:14` | **É a tela que o usuário sempre vê** (ver Achados graves #1) |
| ScoreBadge | 🟨 | interno (PillarHeatmap/FactorRanking) | — | Não | `engagement/diagnostics/ScoreBadge.tsx:10` | — |
| Matriz de risco NR-1 + RiskLevelBadge | 🟨 | `pages/Nr1Risks.tsx`, `hooks/useNr1Risk.ts` | rpc `get_nr1_risk_matrix`, `get_nr1_summary`, `generate_action_plan_from_nr1_category` | Não (deriva de `engagement_answers`=0) | `engagement/nr1/Nr1RiskMatrix.tsx:24-98`; migration `20260726161512…sql:66` | Compliance NR-1 completo em UI, sem nenhum dado de origem |
| Planos de ação 5W2H (card + lista) | 🟨 | `pages/ActionPlans.tsx` | `action_plans`(**0**), `action_plan_items`(0), `action_plan_updates`(0) | Não | `engagement/plans/ActionPlanCard.tsx:21-76`; `plans/ActionPlanItemList.tsx:36-123` | Nenhum plano criado, apesar de 3 gatilhos de geração no código (fator, NR-1, opinião) |
| Canal de opiniões (composer/card/tratativa) | 🟨 | `pages/OpinionChannel.tsx` | `opinions`(0), `opinion_responses`(0), `opinion_supports`(0); `sla_targets`(8) tem dado | Não | `engagement/opinions/OpinionComposer.tsx:35-65`; `opinions/OpinionTreatmentDialog.tsx` | SLA configurado (8 linhas) mas nenhuma manifestação enviada. Tratativa tem resposta oficial, nota interna, seletor **Mover situação agora (sem responder)** (`useSetOpinionStatus`) e plano 5W2H |
| EngagementCharts (StatCard/ChartCard/StrugglingAreas) | 🟨 | `pages/EngagementReports.tsx` | props do page | Parcial | `engagement/EngagementCharts.tsx:75` (`Math.random()` no skeleton) | O bloco "Recomendações de Melhoria" é texto fixo por natureza; agora traz o rótulo explícito de que são sugestões de boas práticas, não análise deste relatório |
| **CAMPAIGNS** |
| CampaignCard + CreateCampaignDialog | ✅ | `pages/SalesCampaigns.tsx` | `sales_campaigns`(**5**), `departments`(4) | **Sim** | `campaigns/CampaignCard.tsx:33-106`; `CreateCampaignDialog.tsx:16-54` | — |
| CampaignProgressChart | 🟨 | `pages/SalesCampaignDetail.tsx` | `campaign_progress_events`(**0**) | Não | `campaigns/CampaignProgressChart.tsx:60-67` | 5 campanhas existem mas nenhum evento de progresso foi registrado |
| Equipes de campanha + rateio `team_split` | 🟨 | `pages/SalesCampaignDetail.tsx` | `campaign_teams`(0), `campaign_team_members`(0) | Não | `campaigns/CampaignTeamsPanel.tsx:49-130`; `CampaignTeamHealthAlert.tsx:18` | Diagnóstico de saúde, rateio e podium prontos e nunca exercitados |
| Trilha de auditoria do rateio (+ reversão + CSV) | 🟨 | `campaigns/CampaignTeamsPanel.tsx:153` | `campaign_team_split_batches`, `_entries`, rpc `revert_campaign_team_split` | Não | `campaigns/CampaignTeamSplitTrail.tsx:92-189` | 373 linhas de compliance sem um lote sequer |
| Importação de resultados + reconciliação | 🟨 | `pages/SalesCampaignDetail.tsx` | `campaign_result_imports`(0), `campaign_result_rows`(0), rpc `apply_campaign_import` | Não | `campaigns/CampaignImportDialog.tsx:36-141`; `CampaignReconciliationPanel.tsx:43-89`; `CampaignImportHistory.tsx:26` (`if imports.length===0 return null`) | Fluxo CSV/XLSX completo (fuzzy match, override manual, reversão) nunca usado |
| MyCampaignBadgeCard | 🟨 | `pages/Profile.tsx` | `campaign_participants`(**0**) | Não | `campaigns/MyCampaignBadgeCard.tsx:21-32` | Sempre renderiza o estado "Aceite e conclua uma campanha" |
| CampaignGoalBetPanel (aposta de meta) | 🟨 | `pages/SalesCampaignDetail.tsx` | `prediction_markets` (**0**, medido 2026-12-13) | Não | `campaigns/CampaignGoalBetPanel.tsx:26-41`; `services/predictionMarketService.ts:109` | Mercado de aposta existe no código e nunca foi aberto — nenhum `prediction_markets` criado |
| **MANAGER** |
| ManagerComponents (StatCard/TeamMemberRow/DepartmentCard/AtRiskAlert) | 🟨 | `pages/ManagerDashboard.tsx` | `profiles`(6), `departments`(4) | Sim (base) | `manager/ManagerComponents.tsx:106` — botão **"Ver Detalhes" sem `onClick`** | Botão morto no alerta de risco; `TeamMemberRow` divide por `questsTotal` sem guarda (`:41`) |
| SuccessionPanel + PositionsList + PlanDetails | 🟨 | `pages/ManagerDashboard.tsx` | `positions`(**0**), `user_positions`(0) | Não | `manager/SuccessionPanel.tsx:76-80` — classes Tailwind **dinâmicas** `from-${stat.color}/10`, `bg-${stat.color}/20`, `text-${stat.color}` | JIT não gera essas classes → KPIs sem cor em prod (ver Achados #3) |
| HighPotentialsPanel | 🟨 | `pages/ManagerDashboard.tsx` | `nine_box_evaluations`(0), `development_plans`(0), `kudos`(0), `mood_entries`(0), `trail_enrollments`(**2**), `attendance_records`(0), `checkins`(0), `user_certifications`(0), `mentorship_pairs`(0); só `goals`(3)/`profiles`(**8**) têm dado (medido 2026-12-12) | Quase nada | `manager/HighPotentialsPanel.tsx:40-44`; `services/highPotentialService.ts` (12 tabelas, 10 vazias) | Score de 6 fatores calculado sobre zeros → ranking sem significado |
| TeamCompetencyDashboard + RecommendationsDialog | 🟨 | `pages/ManagerDashboard.tsx` | `module_progress`(**1**, medido 2026-12-13), `kudos`(0), `attendance_streaks`(0), `quest_assignments`(0), `user_achievements`(14) | Não | `manager/TeamCompetencyDashboard.tsx:68-70` (chave publicável como Bearer), `:43` (`getTopByLevel(20)` = top global, não a equipe) | Ver Achados #4 |
| AICopilotDashboard (alertas + sugestões) | 🟨 | `pages/ManagerDashboard.tsx` | `development_plans`(0), `nine_box_evaluations`(0), `goals`(3), churn (derivado) | Quase nada | `manager/AICopilotDashboard.tsx:41-113`; dispensa só em estado local `:39,140` | Alertas descartados voltam no refresh (sem persistência) |
| ManagerConsolidatedDashboard | 🟨 | `pages/ManagerDashboard.tsx` | idem acima | Não | `manager/ManagerConsolidatedDashboard.tsx:34-52` | Painel 9-Box sempre 0 em todas as 9 células |
| QuestsList / QuestCard / QuestStatsModal / AtribuirQuestDialog | ✅ | `pages/ManagerDashboard.tsx:306` (aba Quests) | `useMyQuests`/`useActivateQuest`/`useArchiveQuest`/`useDeleteQuest`/`useAssignQuest`/`useQuestAssignments`/`useQuestStats` (`manager/QuestsList.tsx:9,27-30`) | Indeterminado (`custom_quests`=0, `quest_steps`=0, `quest_assignments`=0 medidos 2026-12-13) | `manager/QuestsList.tsx`; `manager/AtribuirQuestDialog.tsx` | Acao **"Atribuir a participante"** no menu do card (`QuestCard.tsx`) abre o dialogo; a atribuicao grava em `quest_assignments`, notifica no sino e aparece em `/minhas-missoes` (`pages/MinhasMissoes.tsx`), onde o colaborador avanca etapa e conclui (XP creditado no servidor) |
| **TRAILS / LMS** |
| Catálogo de trilhas (TrailCard + TrailStatsCards) | 🟨 | `pages/LearningTrails.tsx` | `learning_trails`(**3**), `trail_enrollments`(**2**), `trail_prerequisites`(0) | Parcial — catálogo sim, matrícula **2** (medido 2026-12-12) | `trails/TrailCard.tsx:29-33`; `TrailStatsCards.tsx:12-18` | 3 trilhas publicadas; UI de bloqueio por pré-requisito nunca dispara |
| Editor de módulos (TrailModuleEditor + ModuleDraftForm) | ✅ | `pages/TrailDetail.tsx` | `trail_modules`(**12**) | **Sim** | `trails/TrailModuleEditor.tsx:78-181`; `ModuleDraftForm.tsx:36` | Único fluxo de autoria com produção real comprovada (12 módulos) |
| ModuleViewer (player: vídeo/texto/quiz/flashcard/checklist) | 🟨 | `pages/TrailDetail.tsx`, `TrailModuleEditor.tsx:358` (preview) | `module_progress`(**1**, medido 2026-12-13); retomada em localStorage | Parcial (1 registro) | `lms/ModuleViewer.tsx:559-605`; `lib/playerResume` | 854 linhas (a maior peça do escopo) com 1 módulo concluído; o caminho de escrita funciona |
| AICourseBuilderDialog (gerar trilha por IA) | 🟨 | `pages/LearningTrails.tsx` | `ai_course_jobs`(**0**), edge function `triggerBuild` | Não | `trails/AICourseBuilderDialog.tsx:86-95`; polling `:52` | Nenhum job criado — a geração por IA nunca rodou em prod |
| **ONBOARDING** |
| OnboardingWidget + OnboardingModal | ✅ | `pages/Index.tsx` | `onboarding_progress`(**2**) | **Sim** | `onboarding/OnboardingWidget.tsx:12-28`; `OnboardingModal.tsx:28-119` | — |
| TourSpotlight + TourLauncher + dashboardTour | ✅ | `App.tsx` (ambos), `pages/Index.tsx` (tour) | localStorage (sem tabela) | Sim (não depende de DB) | `onboarding/TourSpotlight.tsx:24`; `TourLauncher.tsx:25`; `tours/dashboardTour.ts:3-96` | — |
| goalsTour / trailsTour / allTours | ✅ | `components/onboarding/ToursPadraoRegistrar.tsx` (montado em `App.tsx:404`) | — | Não | `onboarding/tours/dashboardTour.ts:98,128,151`; `onboarding/ToursPadraoRegistrar.tsx:13` | ~~Tours definidos e nunca registrados em nenhuma rota~~ **Corrigido em 2026-12-13**: `availableTours` vinha do `registerTour` e nada chamava `registerTour`, então `TourLauncher` retornava `null` e o auto-start por rota nunca disparava. `ToursPadraoRegistrar` registra `allTours` no mount (desregistra no unmount) e as âncoras `goals-header`, `create-goal-btn`, `goal-progress`, `trails-grid`, `trail-card`, `quests` e `daily-challenges` passaram a existir nas páginas. Teste: `src/test/toursPadraoRegistrados.test.tsx` |
| **CHECKINS** |
| CheckinCard + página de 1:1 | 🟨 | `pages/Checkins.tsx` | `checkins`(**0**), `checkin_templates`(**0**) | Não | `checkins/CheckinCard.tsx:33-90` | Zero 1:1 agendados; sem templates cadastrados |
| CheckinDetailDialog | 🗑️ | **nenhum** | — | Não | Removido (PR #127): `checkins/CheckinDetailDialog.tsx` refazia, com menos recursos e sem IDs reais de ação, o mesmo diálogo que `pages/Checkins.tsx:129-154` já implementa inline (com notas, data formatada e `toggleActionItem` por `itemId`). |
| OneOnOnePreparationPanel (IA) | 🟨 | `pages/Checkins.tsx:21` | `checkins`(0), `development_plans`(0), `mood_entries`(0), `kudos`(0), `nine_box`(0), `goals`(3) | Quase nada | `checkins/OneOnOnePreparationPanel.tsx:34-61`; `services/oneOnOnePreparationService.ts` | Pauta gerada a partir de 7 tabelas, 6 vazias |
| **PDI** |
| Tela de PDI (templates, mentores, check-ins) | ✅ | `pages/Pdi.tsx` (rota `/pdi`), `components/MyDevelopmentPlanWidget.tsx` (atalho) | `pdi_templates`, `pdi_mentors`, `pdi_checkins`, `development_plans`, `development_plan_actions` | **Sim** | `pages/Pdi.tsx` consome `hooks/usePDI.ts` → `services/pdiService.ts`; criar template exige policy de INSERT em `pdi_templates` (hoje só SELECT), e remover mentor exige a policy de DELETE da migration `20261221000000_pdi_mentors_delete_policy.sql`. |
| **GOALS** |
| GoalCard (OKR + Key Results) | ✅ | `pages/Goals.tsx` | `goals`(**3**), `key_results`(**10**) | **Sim** | `goals/GoalCard.tsx:75-282` | Paleta migrada para tokens do tema (`bg-card`, `border-border`, `text-muted-foreground`, `bg-muted`, `shadow-glow-success`) — legível no claro e no escuro; guarda em `src/test/temaClaroGoalCard.test.ts` |
| **SUCCESSION / POSITIONS / CERTIFICATIONS / ATTENDANCE** |
| PositionsList / SuccessionPlanDetails | 🟨 | `manager/SuccessionPanel.tsx` | `positions`(0), `user_positions`(0) | Não | `succession/PositionsList.tsx:15-22`; `SuccessionPlanDetails.tsx:74-83` | Empty states são o único caminho executável hoje. Plano aberto por `useSuccessionPlan` por cargo |
| PositionFormDialog / TaskTemplateFormDialog | 🟨 | `components/admin/PositionsManager.tsx` | `positions`(**0**) | Não | `positions/PositionFormDialog.tsx:28`; `TaskTemplateFormDialog.tsx:35-73` | CRUD pronto (inclusive penalidades de XP) e nenhum cargo cadastrado |
| CertificateActions (PDF + QR de verificação) | 🟨 | `components/CertificationsPanel.tsx` | `user_certifications`(**0**), `certifications`(0) | Não | `certifications/CertificateActions.tsx:26-28` (`if !code \|\| !cert return null`) | Componente sempre retorna `null` em produção |
| TeamAttendanceCard | ✅ | `pages/Attendance.tsx` | `attendance_records` | Sim | `attendance/TeamAttendanceCard.tsx` | `useTeamAttendance` com seletor de dia, taxa de pontualidade, atraso por pessoa, skeleton, erro com "Tentar novamente" e vazio explícito; escondido para quem não é admin/manager (RLS "Managers can view team attendance") |
| AttendanceCharts | 🟨 | `pages/Attendance.tsx` | `attendance_records`(**0**), `attendance_settings`(0), `attendance_streaks`(0) | Não | `attendance/AttendanceCharts.tsx:20-32` | Gráficos com arrays vazios; `formatter` usa `any` (`:51`) |
| **QUEST-BUILDER** |
| BasicInfo/Advanced/Steps + IconPicker + QuestStepEditor + QuestPreview | 🟨 | `pages/QuestBuilder.tsx` | `custom_quests`(0)/`quest_steps`(0) — medido 2026-12-13 | Não | `quest-builder/QuestFormSections.tsx:34,105,189`; `QuestStepEditor.tsx:20`; `QuestPreview.tsx:33` | Construtor completo, nenhuma quest customizada criada |
| **SEQUENCE (SOP)** |
| SequenceStepList (jogo de ordenação) | ✅ | `pages/SequenceGamePage.tsx` | `sequence_procedures`(**3**), `sequence_steps`(**20**) | **Sim** (conteúdo) | `sequence/SequenceStepList.tsx:17-24` | Conteúdo real publicado; tentativas não medidas |
| SequenceProcedureStatsCard (+ CSV/PDF) | 🟨 | `pages/SequenceProcedureAdminPage.tsx` | `sequence_attempts` (**0**, medido 2026-12-13) via `useSequenceProcedureStats` | Não | `sequence/SequenceProcedureStatsCard.tsx:76,198` (branch `attempts === 0`) | Estatísticas prontas, nenhuma tentativa registrada |
| **COPILOT** |
| CopilotAlertSection (Urgent/Compact) + CopilotSuggestions | 🟨 | `manager/AICopilotDashboard.tsx:19-22` | fontes vazias (ver AICopilot) | Não | `copilot/CopilotAlertSection.tsx:59,118`; `CopilotSuggestions.tsx:20-21` | — |
| ~~CopilotAlertCard.tsx~~ | 🗑️ | **nenhum** | — | — | Removido: duplicava `CopilotAlertSection.tsx:24-52` (`getAlertStyle`/`getAlertIconColor`/`CopilotAlert` idênticos) — 115 linhas órfãs |
| **DASHBOARD** |
| DashboardHeader | ✅ | `pages/Index.tsx` | `profiles`, `useUserRank` | Sim | `dashboard/DashboardHeader.tsx:40-49` | **`<MiniStreakTracker streak={7} />` hardcoded** (`:195`) — streak falso no header desktop |
| DashboardLeftColumn / DashboardRightColumn | ✅ | `pages/Index.tsx` | orquestradores (~35 widgets) | Sim | `dashboard/DashboardLeftColumn.tsx:21`; `DashboardRightColumn.tsx:30` | Muitos widgets filhos apontam para tabelas vazias (`kudos`, `mood_entries`, `celebrations`, `enps_surveys`) |
| DashboardFooter | 🟨 | `pages/Index.tsx` | **nenhuma** | Não | `dashboard/DashboardFooter.tsx:30,35,40,57` — "Systems Online", "Security: Max", "Latency: 12ms", "Engine v4.2.0" | Telemetria 100% fictícia exibida como status real |
| LazyWidget | ✅ | `pages/Index.tsx`, colunas | — | Sim | `dashboard/LazyWidget.tsx:18-52` | — |
| ~~DashboardTabs + useDashboardTabs~~ | — | — | — | — | removido em 2026-12-11 | Órfão sem consumidor e sem conteúdo próprio: as 8 abas repetem o menu lateral e a barra inferior, e cada seção já tem rota (`/goals`, `/conquistas`, `/trails`, `/feed`, `/minhas-missoes`, `/estatisticas`, `/loja`). Nenhuma query ou regra de negócio vivia ali — só o seletor visual |
| **STATS / PUSH** |
| PersonalStatsCharts | 🟨 | `pages/PersonalStats.tsx` | `user_achievements`(14)/`quest_assignments`(0) — medido 2026-12-13 | Parcial | `stats/PersonalStatsCharts.tsx:43-51` | Série de conquistas tem dado; a de quests fica vazia |
| PushDeviceList | 🟨 | `pages/Profile.tsx`, `pages/SecurityDashboard.tsx` | `push_subscriptions`(0) — medido 2026-12-13 | Não | `push/PushDeviceList.tsx:61-62` | Nenhuma inscrição de push registrada |
| PushSyncHistory | 🟨 | `pages/Profile.tsx` | `push_sync_events`(0) — medido 2026-12-13 | Não | `push/PushSyncHistory.tsx:31-33`; `hooks/usePushDevice.ts:148` | Histórico de sincronização sempre vazio |

---

## Features dormentes

Código completo, rota registrada em `App.tsx`, zero linhas na tabela de destino — prontas para "ligar" com dado, não para declarar entregues:

1. **Diagnóstico de clima completo** (`/engajamento/diagnostico`, `App.tsx:269`) — 9 componentes, 7 RPCs, `engagement_answers` = 0.
2. **Benchmark de mercado** — `climate_benchmarks` = 0; o seletor setor/porte (`BenchmarkComparison.tsx:56-79`) não tem base nenhuma.
3. **Matriz de risco NR-1** (`App.tsx:272`) — compliance legal inteiro em UI, sem fonte de dado.
4. **Planos de ação 5W2H** (`App.tsx:271`) — 3 geradores automáticos (fator, NR-1, opinião) e `action_plans` = 0.
5. **Canal de opiniões** (`App.tsx:270`) — SLA já configurado (`sla_targets`=8), `opinions` = 0.
6. **Coleta contínua de engajamento** — 24 perguntas atribuídas, 0 respostas: dormente **no meio do funil**.
7. **Equipes + rateio coletivo de campanha** — painel, diagnóstico de saúde, auditoria e reversão prontos; `campaign_teams` = 0.
8. **Importação/reconciliação de resultados de campanha** — parser CSV/XLSX, fuzzy match e reversão transacional; `campaign_result_imports` = 0.
9. **Matrículas e player de trilha** — 3 trilhas e 12 módulos publicados, `trail_enrollments` = **2** (medido 2026-12-12) e `module_progress` = 0. **Medido de novo em 2026-12-13: `module_progress` = 1** — o player gravou o primeiro registro desde então.
10. **Geração de trilha por IA** — `ai_course_jobs` = 0.
11. **Check-ins 1:1 + preparação por IA** (`App.tsx:273`) — `checkins` = 0, `checkin_templates` = 0.
12. **Sucessão + cargos + tarefas por cargo** — `positions` = 0 e `user_positions` = 0 travam SuccessionPanel, PositionsManager e HighPotentials.
13. **Certificados (PDF + QR)** — `user_certifications` = 0; `CertificateActions` sempre retorna `null`.
14. **Ponto / assiduidade** — `attendance_records` = 0.
15. **High Potentials e 9-Box** — `nine_box_evaluations` = 0; painel consolidado do gestor mostra 9 zeros.

## Achados graves

**1. O diagnóstico de clima é estruturalmente inalcançável neste tenant, não apenas vazio.**
`MIN_RESPONDENTS = 5` (`services/engagementDiagnosticsService.ts:12`) e a mesma regra no banco (`engagement_min_respondents()` → 5, migration `20260726160221…sql:1-3`, aplicada em `WHERE respondents >= …` na linha 46). Com `profiles = 6` e `departments = 4`, qualquer recorte por departamento precisaria de ≥5 dos ~1,5 colaboradores do departamento. Mesmo que as respostas passassem a existir, a tela só mostraria `AnonymityGuardNotice`. Nove componentes (~1.100 linhas) e sete RPCs ficam inertes por design.

**2. O funil de engajamento está partido no meio — o rastro de erro existe, a causa não está diagnosticada.**
Revalidado em 2026-12-08. O `catch {}` vazio do widget (`engagement/ContinuousSurveyWidget.tsx:95-97`)
só delega: o hook `useSubmitEngagementAnswer` (`hooks/useContinuousEngagement.ts:44-47`) já mostra
`toast.error` com a mensagem, e o service loga antes de relançar
(`services/continuousEngagementService.ts:140-143` — `logger.error("Falha ao registrar resposta…")`).
Houve `engagement_question_assignments = 24` e `engagement_answers = 0` — perguntas distribuídas e
nenhuma resposta gravada. ~~**Continua aberto:** a causa precisa ser lida no log, não inferida.~~
**DIAGNOSTICADO em 2026-12-12 — não é bug de RPC/RLS.** Executado em produção, dentro de transação com
`ROLLBACK` e identidade de um dos usuários atribuídos: `submit_engagement_answer(cycle, question, '{"value":8}', 8, NULL)`
retornou o uuid `27966fbd-6c8b-4d1d-a72f-c1f6d4be341e`, sem erro; o `ROLLBACK` descartou a gravação.
Estrutura conferida e consistente: `engagement_answers` tem as 11 colunas usadas pela RPC, `team_members.joined_at`
existe, e as 4 RPCs do funil (`get_active_engagement_cycle`, `assign_engagement_questions`, `submit_engagement_answer`,
`get_engagement_cycle_progress`) existem em `pg_proc`. As 24 assignments seguem pendentes (`answered_at IS NULL` = 24/24)
porque nenhum dos usuários atribuídos abriu `/engajamento` — o widget só existe nessa página
(`pages/ContinuousEngagement.tsx:42`, rota `App.tsx:311`, menu `menus.tsx:163`). **Conclusão: adoção, não defeito.**
As 6 features dormentes abaixo continuam inertes por falta de resposta, mas nada no banco está bloqueado.

**3. ~~`SuccessionPanel` gera classes Tailwind dinâmicas que o JIT não compila~~ — RESOLVIDO em 2026-12-08.**
As classes eram interpoladas (`from-${stat.color}/10`, `bg-${stat.color}/20`, `text-${stat.color}`) e o
JIT nunca as compilava: os 4 cards de KPI renderizavam sem cor nem fundo. Agora cada card carrega as
classes completas em campos literais — `cardClass`, `iconBgClass`, `iconClass`
(`SuccessionPanel.tsx:71-74`, consumidas em `:76-80`), então o Tailwind as encontra na varredura
estática. As cores também passaram a vir dos tokens de estado (`primary`, `success`, `destructive`,
`warning`) em vez da paleta crua, como exige `src/test/coresSemanticas91.test.ts`.

**4. ~~`TeamCompetencyDashboard` trata o top-20 global como "minha equipe" e chama edge com a chave publicável~~ — RESOLVIDO em 2026-12-08.**
A chamada da edge function passou a usar `invokeEdgeSafe("trail-recommendations", …)`
(`TeamCompetencyDashboard.tsx:81-83`) — JWT da sessão, 401/429/402 em PT-BR — numa etapa anterior.
A fonte da equipe também foi corrigida: saiu `profilesService.getTopByLevel(20)` (os 20 maiores níveis
da organização, sem filtro) e entrou `useAllTeamMembers()` cruzado com `useProfiles()`
(`:43-51`) — a lista agora são os `team_members` de fato cadastrados, com os perfis já em cache pelo
`ManagerDashboard`. `src/test/equipeRealGestor.test.ts` guarda a regressão.

**5. Arquivos mortos já removidos neste diretório.**
- ~~`dashboard/DashboardTabs.tsx`~~ (163 linhas): **removido em 2026-12-11**. Antes de remover, o bug de set-state dentro do inicializador foi corrigido (`lerAbaSalva`) e coberto por teste; nada além do seletor visual ficou de fora — as 8 abas não carregam conteúdo próprio, todas caem em seções que já têm rota e entrada no menu lateral/barra inferior. Montar exigiria transformar o `Index.tsx` em abas (decisão de layout) ou duplicar a navegação existente.

**Menções honrosas — revalidadas em 2026-12-08:**
~~`manager/ManagerComponents.tsx:106` — botão "Ver Detalhes" sem `onClick`~~ — ligado (abre o diálogo
com XP/streak/quests de cada membro em risco).
~~`dashboard/DashboardFooter.tsx:30-57` — "Systems Online / Security: Max / Latency: 12ms / Engine v4.2.0"
fabricado~~ — as métricas inventadas saíram: o rodapé mostra conexão real (`navigator.onLine`, com
listeners de `online`/`offline`) e a versão real do build (`import.meta.env.VITE_APP_VERSION`).
~~`dashboard/DashboardHeader.tsx:195` — `streak={7}` hardcoded~~ — usa `perfilAtual?.streak`
(`useCurrentProfile()`).
~~`goals/GoalCard.tsx:88-158` — paleta dark-only com hex e `text-slate-*` fixos, quebrando o tema claro~~ —
tudo virou token do tema (`bg-card`, `border-border/50`, `text-muted-foreground`, `bg-muted/20`, `bg-muted/50`,
`shadow-glow-success`), então funciona nos dois temas. ~~`engagement/EngagementCharts.tsx:137-147` — as 4
"Recomendações de Melhoria" são texto fixo apresentado como análise~~ — o bloco continua fixo (por
desenho), mas agora diz isso ao usuário no subtítulo.

---

## UI, Segurança, Auth e Mobile

# Auditoria de estado — `src/components/{security,auth,effects,mobile,accessibility,ui}`

Repo: `/home/user/task-gifts-v2` · data da medição: 2026-08-16
Método: leitura integral de security/ (16), auth/ (7), effects/ (8), mobile/ (15), accessibility/ (5) = **51 arquivos**.
ui/ (67 arquivos) auditado **em altitude** (inventário + grep de importadores + inspeção pontual), conforme escopo.
Evidências de backend (fora do escopo, citadas como prova): `src/services/*`, `src/hooks/*`, `src/pages/Auth.tsx`, `src/lib/edgeAvailability.ts`, `supabase/migrations/*`, `supabase/functions/verify-ip/index.ts`.

Legenda: ✅ IMPLEMENTADO_TOTAL · 🟨 IMPLEMENTADO_PARCIAL · 🟦 SUGERIDO_OU_INICIADO · ⬛ MORTO_OU_ABANDONADO

---

## Segurança e Auth

### `src/components/security/` (16 arquivos, 3.285 linhas)

| Arquivo | Consumidores (grep) | Tabela / RPC / Edge | Estado real medido | Cls |
|---|---|---|---|---|
| `index.ts` (12 ln) | **NENHUM** — nenhum arquivo importa `@/components/security` (grep global vazio); todos os consumidores usam caminho direto | — | Barrel sem um único importador (o arquivo é morto; **os 11 componentes não são** — todos têm importador direto, revalidado 2026-12-12). `ReauthProvider`/`useReauth` vêm do caminho direto em 3 arquivos | ⬛ |
| `SecurityAlertsPanel.tsx` (416) | `pages/SecurityDashboard.tsx`, `pages/RateLimitDashboard.tsx` | `security_alerts` SELECT `:63-67`, UPDATE `:103-110`, realtime INSERT `:75-94` | Código completo (filtros, runbook, resolução). **`security_alerts` = 0 linhas em produção** → painel sempre vazio; realtime nunca dispara | 🟨 |
| `PasskeysPanel.tsx` (353) | `pages/SecurityDashboard.tsx` | via `useWebAuthn` → `webauthn_credentials` (`services/webauthnService.ts:112,200,305,327,356,373,387`) | CRUD completo de passkeys. **`webauthn_credentials` = 0** → lista sempre vazia. Texto afirmativo "Não pode ser roubado por phishing" (`:261`) sobre um recurso sem verificação de assinatura no servidor (ver Achado #2) | 🟨 |
| `BlockedIPsPanel.tsx` (285) | `SecurityAdminTab.tsx:6`, `pages/RateLimitDashboard.tsx`, `pages/SecurityDashboard.tsx` | `blocked_ips` via `securityService.getBlockedIPs/blockIP/unblockIP` (`services/securityService.ts:38,46,52`) | UI de bloqueio manual funcional. **`blocked_ips` = 0**. ~~nenhum enforcement no cliente lê esta tabela~~ → **corrigido em 2026-12-12**: o gate `supabase/functions/verify-ip/index.ts` consulta `is_ip_blocked` antes da whitelist (bloqueio vence allowlist) e o cron de 15 min `varredura-brute-force` (`public.varrer_brute_force_e_bloquear`, migration `20261261000000`) bloqueia IPs com ≥10 falhas de login reais na janela — antes o único chamador de `auto_block_ip` era `log_login_attempt`, órfão no cliente desde S16. Verificado ao vivo: 10 falhas → `blocked_ips` + `security_alerts.ip_blocked`, segunda execução não duplica | ✅ |
| `RateLimitRulesPanel.tsx` (272) | `SecurityAdminTab.tsx:8`, `pages/RateLimitDashboard.tsx`, `pages/SecurityDashboard.tsx` | `rate_limit_rules` (`services/securityService.ts:59,70,76,83,89`) | CRUD de regras completo. **`rate_limit_rules` = 10** (seed de `20251231115905…sql:120` + 5 regras por função de `20261260000000…sql`) e `rate_limit_logs` passa a ter produtor (`_shared/rate-limiter.ts` → `aplicarLimiteDeTaxa`), que grava o evento bloqueado — ver item 4 de "Segurança". O switch "Ativo" (`:230-233`) agora muda comportamento nas 5 Edge Functions que usam a guarda | 🟩 |
| `ReauthProvider.tsx` (244) | `components/Providers.tsx:21,121-133`, `components/auth/TwoFactorSetup.tsx:16,126,428` | `supabase.auth.signInWithPassword` `:70`; `useTwoFactor.verifyToken` `:104` | ~~Provider nunca montado~~ — **Revalidado 2026-12-11**: montado em `Providers.tsx:121` envolvendo toda a árvore de rotas. `requireReauth` chamado em `TwoFactorSetup:428` para desativar 2FA. Código funcional. | ✅ |
| `SessionsPanel.tsx` (242) | `pages/SecurityDashboard.tsx`, `pages/RateLimitDashboard.tsx` | `session_logs` SELECT `:44-48`, UPDATE `:56-62`, `:77-84` | ~~"Encerrar sessão" apenas grava `is_active=false` em `session_logs`. **`session_logs` = 0** → tabela vazia~~. ✅ **Corrigido em 2026-12-12 (PR #734)**: `detect-new-device` agora insere linha em `session_logs` a cada login — `index.ts:48-61` (service role, contorna RLS). Migration `20261212080000` adiciona policy `INSERT ... WITH CHECK (user_id = auth.uid())`. Não-revogação de JWT é limitação documentada do Supabase; o componente já exibe aviso (`:197`): "o token continua válido até expirar". **Medição 2026-12-12: `session_logs` continua em 0.** O caminho de escrita funciona (insert como `service_role` devolve linha; probe com `ROLLBACK` confirmado). **Prova de execucao em producao (2026-12-13)**: a edge `detect-new-device`, chamada com sessao real de usuario, respondeu `200 {"is_new_device":false}` e gravou a linha em `session_logs` (0 -> 1; a linha de teste foi apagada depois). Mas nenhum login real passou pelo fluxo — os logins de teste vão direto ao Supabase Auth e não passam por `useAuth.registerDevice`. É adoção, não defeito | 🟨 → ✅ (população); limitação JWT por design |
| `DevicesPanel.tsx` (196) | `pages/SecurityDashboard.tsx` | `user_devices`, `new_device_alerts` via `hooks/useDeviceDetection.ts:124,139,155,167,182` | Confiar/remover dispositivo implementado. **`user_devices` = 1, `new_device_alerts` = 1** (medido 2026-12-13: as duas linhas são do teste e2e de 2026-11-22, fingerprint `e2e_test_fp_4243` — adoção real continua 0) → sempre "Nenhum dispositivo registrado" | 🟨 |
| `LoginAttemptsPanel.tsx` (149) | `SecurityAdminTab.tsx:7`, `pages/RateLimitDashboard.tsx`, `pages/SecurityDashboard.tsx` | `login_attempts` SELECT `:31-36`, `refetchInterval: 30000` `:39` | **`login_attempts` = 1.312 linhas** (medido 2026-12-12), alimentado por `hooks/useLoginLockout.ts:54` (`log_login_attempt`). **Atenção:** todas as linhas recentes são de sondagem automatizada (`nao.existe.*@taskgifts.internal`, `attempt_type=password`, `error_message='Invalid login credentials'`) — não é tráfego humano, é o monitor de login testando a própria RPC | 🟨 |
| `SecurityOverviewTab.tsx` (165) | `pages/SecurityDashboard.tsx` | Nenhuma — 100% props | Componente puramente apresentacional. **Problema: o score circular (`:36-46`) e o card "Sua conta está bem protegida!" (`:111-116`) derivam de contadores que hoje são todos 0** — a ausência de alertas é lida como segurança | ✅ (código) / ver Achado #4 |
| `PushOutboxHealthPanel.tsx` (231) | `SecurityAdminTab.tsx:9` | RPC `get_push_outbox_health` `:56`, RPC `requeue_push_outbox` `:67` — ambas existem nas migrations | Painel completo e funcional, com mutation de reenfileiramento real. Não é controle de segurança (é saúde de fila de push) | ✅ |
| `PushOutboxHealthTrend.tsx` (144) | `SecurityAdminTab.tsx:10` | RPC `get_push_outbox_health_trend` `:47` (existe) | Série 48h + regressão linear local (`:29-41`). Funcional | ✅ |
| ~~`SecurityNotificationsToggle.tsx` (223)~~ | `pages/SecurityDashboard.tsx` | `localStorage['security-notification-prefs']` `:23,37`; `useSecurityPushNotifications` | ✅ **Corrigido em 2026-12-12 (PR #733, mergeado)**: helper `src/lib/securityNotificationPrefs.ts` criado como SSOT. `useSecurityPushNotifications.ts:91,119,139,164` passa a verificar `getSecurityNotificationPrefs().categoria` a cada evento antes de notificar. 5 testes em `securityNotificationPrefsGating.test.ts` cobrem default + cada categoria desligada isoladamente | ✅ |
| `SlaTargetEditor.tsx` (146) | `pages/SecurityRunbook.tsx` | `sla_targets` via `lib/slaTargets.ts:145,156` (tabela existe) | Validação pura + persistência real. Funcional | ✅ |
| `AlertHeatmap.tsx` (139) | `pages/SecurityRunbook.tsx` | RPC `get_alert_heatmap_30d` `:25` (existe) | Heatmap + export CSV funcional. Com `security_alerts` = 0, renderiza "Sem alertas no período. 🎉" (`:93-95`) | 🟨 |
| `SecurityAdminTab.tsx` (68) | `pages/SecurityDashboard.tsx` | Composição de 5 painéis | Apenas composição/tabs | ✅ |

### `src/components/auth/` (7 arquivos, 934 linhas)

| Arquivo | Consumidores | Tabela / RPC / Edge | Estado real medido | Cls |
|---|---|---|---|---|
| `AuthFormContent.tsx` (273) | `pages/Auth.tsx` | — (props) | Formulário login/signup/forgot + lockout visual. Lockout real vem de `hooks/useLoginLockout.ts:28` (RPC `check_login_lockout`) | ✅ |
| `TwoFactorSetup.tsx` (228) | `pages/SecurityDashboard.tsx`, `pages/Profile.tsx` | `user_two_factor` via `services/twoFactorService.ts:70,82,124,177` | UI de setup TOTP completa (QR via `qrcode`, secret, backup codes). Escreve `totp_secret` e `backup_codes` **em texto puro** na tabela. **`user_two_factor` = 0 linhas** → nenhum usuário ativou | 🟨 |
| `TwoFactorVerify.tsx` (108) | `AuthFormContent.tsx:7` | — (callback) | InputOTP + auto-submit. Corretamente delega a verificação. **O verificador a jusante é furado** — ver Achado #1 | 🟨 |
| `AuthScreens.tsx` (100) | `pages/Auth.tsx` | — (props) | `IpCheckingScreen`/`IpBlockedScreen`/`AuthLoadingScreen`. **`IpBlockedScreen` é inalcançável na configuração atual** — ver Achado #3 | 🟨 |
| `PasskeyLogin.tsx` (95) | `pages/Auth.tsx:23,360` | `webauthnService.authenticate` `:35`; edge function `passkey-auth`; `supabase.auth.getSession` `:42` | ~~Zero importadores~~ — **Revalidado 2026-12-11**: importado e montado em `Auth.tsx:360`. A verificação de assinatura ocorre na edge function `passkey-auth` (documentado no JSDoc de `PasskeyLogin.tsx:18`), não no cliente. Componente funcional. | 🟨 (autenticação WebAuthn depende da edge `passkey-auth` estar deployada) |
| `GoogleOAuthButton.tsx` (42) | `pages/Auth.tsx` | — (callback `onClick`) | Botão puro; o handler está em `pages/Auth.tsx` | ✅ |
| `AuthBranding.tsx` (88) | `pages/Auth.tsx` | — | Branding + background animado. Features listadas (`:33-38`) são texto de marketing estático | ✅ |

### Veredito dos 6 controles de segurança

**1. 2FA / TOTP — ✅ no código e no banco (PR #746, 2026-12-12)**
- UI existe: `auth/TwoFactorSetup.tsx` (setup), `auth/TwoFactorVerify.tsx` (verificação).
- ~~Grava em **`user_two_factor`** (`services/twoFactorService.ts`) — `totp_secret` e `backup_codes` em texto puro~~ **Reescrito**: o serviço só fala com RPCs `two_factor_*` (`SECURITY DEFINER`, migração `20261250000000_two_factor_no_servidor.sql`). O segredo nunca sai do banco; `hmac(segredo, contador, 'sha256')` recalcula o TOTP no servidor e os backup codes são comparados por SHA-256.
- Tabela é acessível ao cliente apenas por `GRANT SELECT` de colunas de estado (`is_enabled`, `verified_at`, ...); `REVOKE ALL` do resto.
- **0 linhas em produção** → nenhum usuário tem 2FA; o gate nunca é exercido.
- ~~**Bypass:** `Auth.tsx:185` faz `signOut()` antes de `handle2FAVerify` e a RLS esconde a linha, então `verifyToken` devolvia `true` para qualquer código~~ **Corrigido**: `verifyToken` é fail-closed (erro de rede/RPC reprova) e a verificação do código acontece no banco, onde `auth.uid()` continua válido dentro da função `SECURITY DEFINER`.
- ~~**Backup codes com `Math.random()`**~~ **Corrigido**: gerados por `gen_random_bytes` no banco e guardados como hash.

**2. WebAuthn / Passkeys — ✅ (registro e login implementados; sem credencial em produção)**
- UI: `security/PasskeysPanel.tsx` (registro/rename/remove) e `auth/PasskeyLogin.tsx` (montado em `Auth.tsx:360` — ~~órfão~~ **Revalidado 2026-12-11**).
- Tabelas: **`webauthn_credentials`** e **`webauthn_challenges`** (`services/webauthnService.ts:104,112,200,217,243,305,327,336,356,373,387`), RPCs `get_passkeys_by_email` e `user_has_passkeys` (existem nas migrations).
- **`webauthn_credentials` = 0, `webauthn_challenges` = 0** → nada registrado.
- ~~A "verificação" é falsa: `webauthnService.authenticate` (`:271-345`) nunca verifica `response.signature` contra `public_key`, e o `challenge` nunca é comparado.~~ **Corrigido em 2026-12-12**: `authenticate` (`:301+`) delega a verificação criptográfica à edge function `passkey-auth` (`action: "verify"`, enviando `signature`, `authenticatorData`, `clientDataJSON`, `credentialId` e `maxAttempts: 1`) e só aceita sucesso com `tokenHash` + `email` na resposta — o cliente não decide mais o resultado.
- ~~Mitigado apenas por acidente: `PasskeyLogin.tsx:39-46` exige sessão Supabase pré-existente~~ / ~~inoperante por desenho~~ **Corrigido em 2026-12-13 (auditoria desta rodada)**: o fluxo é completo ponta a ponta — `webauthnService.authenticate` chama `passkey-auth` em `options` (`:310`) e `verify` (`:353`) e, com o `tokenHash` devolvido, executa `supabase.auth.verifyOtp({ token_hash, type: "magiclink" })` (`:383-388`), que **cria a sessão**; o `getSession()` de `PasskeyLogin.tsx` só confere o resultado. A edge existe em `supabase/functions/passkey-auth/index.ts` e emite o link via `admin.auth.admin.generateLink` (`:417-418`); o botão só aparece com a edge publicada (`Auth.tsx`: `isFunctionDeployed("passkey-auth")`). Login por passkey **funciona**; o que falta é credencial registrada (0 linhas).

**3. IP whitelist / Geo-blocking — 🟨 → efetivamente ⬛ na config atual**
- UI de whitelist: `components/admin/IpWhitelistManager.tsx` (fora do meu escopo) via `hooks/useIpWhitelist.ts` → `services/ipWhitelistService.ts:40,52,69,82,95` (`ip_whitelist`, `ip_access_logs`) + RPCs `is_ip_whitelisted`, `log_ip_access`.
- Telas de bloqueio: `auth/AuthScreens.tsx` (`IpCheckingScreen`, `IpBlockedScreen`).
- Edge: `supabase/functions/verify-ip/index.ts`. ~~`supabase/functions/verify-geo/index.ts`~~ — **podada**:
  `supabase/functions` tem 22 diretórios e nenhum `verify-geo` (revalidado 2026-12-13; a produção também
  não a tem, `05-edge-functions.md:17`). A única menção remanescente em `src/` é um exemplo em comentário
  (`lib/edgeAvailability.ts:24`), sem dependência de runtime.
- **Todas as tabelas vazias**: `ip_whitelist`=0, `blocked_ips`=0, `geo_allowed_countries`=0, `geo_blocking_rules`=0, `ip_access_logs`=0, `geo_access_logs`=0 (`geo_settings`=1).
- **Servidor é fail-closed em falha**: `verify-ip/index.ts:33-58` — erro de contagem/bloqueio ⇒ `allowed: false, reason: 'whitelist_check_error'` com HTTP 503 e linha em `ip_access_logs` (comentário explícito "Fail closed"); só a whitelist **vazia** libera (`reason: 'whitelist_empty'`), o que é decisão de produto (recurso desligado). ~~erro de contagem → `allowed: true`~~ **desatualizado**.
- **Cliente fail-open por decisão, com telemetria**: `lib/ipAccess.ts:32-54` concentra a consulta (cache de módulo em `:19-30`, compartilhada por `Auth.tsx:46-58` e `IpAccessGuard`). Indisponibilidade da edge ⇒ `LIBERADO_POR_FALHA` (`:12-17`) **mas** `logger.apiError` registra `requestId` nas duas saídas (`:42-46` e `:51`), com comentário justificando que indisponibilidade não pode travar o acesso. ~~`.env` vazio ⇒ libera sem chamar a edge~~ — `verify-ip` está na allowlist compilada de produção (ver STATUS no topo do doc) e `VERIFIED_DEPLOYED` mantém `passkey-auth`/`ai-coach` sempre incluídas (`lib/edgeAvailability.ts:44`).
- Resultado: `IpBlockedScreen` só é alcançável quando a whitelist tem IPs ativos — hoje `ip_whitelist` = 0, então o gate está desligado por configuração, não por bug.
- ~~**`ipWhitelistService.checkIpWhitelisted` órfão + policy sem `is_ip_whitelisted`**~~ **Auditado em 2026-12-13, veredito corrigido em 2026-12-14 por auditoria ao vivo do catálogo de produção (`pg_proc.proacl`)**: `checkIpWhitelisted` (`services/ipWhitelistService.ts`) só é chamado pelo próprio teste (`src/test/ipWhitelistService.test.ts:84`) e nenhuma policy usa `is_ip_whitelisted` — a decisão de acesso fica na edge `verify-ip` (service role), que é onde deve estar. **Mas o `EXECUTE` não estava revogado**: `20261226120000_revoga_execute_anon_security_definer.sql` lista `is_ip_whitelisted` em duas categorias ao mesmo tempo — `app_calls` (`:77`, concede a `authenticated`) e `anon_ok` (`:98`, **reconcede a `anon`**) — e a produção devolve `postgres | authenticated | anon | service_role` para `is_ip_whitelisted`, `is_ip_blocked` e `log_ip_access`. Com a anon key publicada no bundle, qualquer visitante podia (a) testar se um IP está na allowlist — exatamente o dado que a policy de `ip_whitelist` esconde atrás de `has_role(auth.uid(),'admin')` — e (b) forjar linhas no log de auditoria `ip_access_logs`. Impacto hoje é nulo porque `ip_whitelist` = 0 linhas; passa a valer no dia em que o admin cadastrar o primeiro IP. Fechado em `supabase/migrations/20261249000000_revoga_execute_anon_funcoes_de_sessao.sql` — **aplicado em produção em 2026-12-12** (PR #752). Medido em `pg_proc.proacl` depois da aplicação: `is_ip_whitelisted`/`is_ip_blocked` → `postgres`, `service_role`; `log_ip_access` → `postgres`, `authenticated`, `service_role`; **0** das 17 funções de sessão ainda tem `anon=X` e todas as 17 mantêm `authenticated=X`. **Resíduo fechado em 2026-12-12 (`20261259000000_log_ip_access_so_service_role.sql`, PR #761):** o `authenticated` que sobrou em `log_ip_access` existia só para `ipWhitelistService.logAccess`, que também é órfão (nenhum call site em `src/` fora do serviço e do teste). Como a função é `SECURITY DEFINER` e grava `user_id`/`was_allowed`/`reason` direto do chamador, qualquer usuário logado podia inserir auditoria falsa atribuída a outra pessoa — e `ip_access_logs` não tem policy de INSERT, então a função é o único caminho de escrita. Agora as três funções de IP têm ACL `postgres, service_role`; prova de negação: `SET LOCAL ROLE authenticated` → `42501 permission denied`, `service_role` grava. Os dois métodos órfãos do serviço (`checkIpWhitelisted`, `logAccess`) ficam no código como API não usada — nenhum efeito em produção.
- **Superfície `anon` remanescente (medida, não estimada)**: das 35 funções `SECURITY DEFINER` de `public` que ainda respondem `anon=X` em produção, 17 são de gamificação/onboarding/trilha (`advance_challenge`, `advance_mission`, `ensure_onboarding_progress`, `sync_trail_progress`...) e todas recusam `auth.uid()` nulo — eram superfície sem uso (defesa em profundidade), fechadas na mesma migration. As outras 18 são legítimas: fluxo pré-login (`check_login_lockout`, `request_password_reset`, `validate_api_key`...), helpers de policy (`has_role`, `get_user_department_id`) e duas funções de trigger/event trigger (`trail_enrollment_progresso_real`, `rls_auto_enable`) que não são chamáveis por RPC — o grant ali é inerte.
- **Leitura anônima de dado de usuário (fechada nesta rodada, PR #793)**: a auditoria de `pg_policies` achou **6 tabelas com `SELECT` para `public`** (o que inclui `anon`) — `activity_comments`, `activity_reactions`, `announcement_reactions`, `quiz_scores`, `user_avatar_config`, `user_avatar_items`. Como a anon key vai no bundle da aplicação, qualquer visitante sem login lia essas linhas pela REST API. `quiz_scores` é o caso concreto: tem `user_id`, `score`, `correct_answers`, `total_questions`, `streak_bonus`, `time_bonus`, `played_at` — desempenho individual. Origem: `20261228140000_congela_rls_e_grants_producao.sql:725-728` e `:1229-1230` (retrato do RLS vivo copiado `TO public`). Migration `20261264000000_leitura_de_dados_de_usuario_so_autenticado.sql` reescreve as 7 policies `TO authenticated`, sem tocar nos GRANTs; `user_leagues` ficou de fora de propósito (é ranking compartilhado, não dado pessoal). Prova em Postgres descartável: `scripts/db-tests/leitura-de-dados-de-usuario.sql` → anon lê **0** linha nas seis, `authenticated` continua lendo tudo. Impacto hoje é pequeno (`quiz_scores`=1, as outras quatro =0) mas a exposição era estrutural. Catálogo/config pré-login (`organizations`, `achievements`, `permissions`, `geo_*`, `roles`) permanece público por decisão.

**4. Rate limiting — 🟩 no que existe de enforcement (5 Edge Functions), 🟨 nas regras de `/auth/*`**
- UI: `security/RateLimitRulesPanel.tsx` (CRUD completo), `pages/RateLimitDashboard.tsx`.
- Tabela: `rate_limit_rules` (`services/securityService.ts:59-93`) — **10 regras** desde 2026-12-12: as 5 originais do seed `20251231115905…sql:120` + 5 por função (`/functions/ai-coach`, `/functions/trail-recommendations`, `/functions/competency-alerts`, `/functions/churn-prediction`, `/functions/generate-quiz-questions`), com os mesmos limites que estavam codificados no `RATE_LIMITS`.
- **Enforcement implementado em 2026-12-12** (`20261260000000_produtor_rate_limit_logs_e_regras_efetivas.sql` + `_shared/rate-limiter.ts`): `aplicarLimiteDeTaxa(req, nomeDaFuncao, corsHeaders, configPadrao)` resolve `rate_limit_regra_efetiva('/functions/<nome>')` (match exato antes do wildcard), aplica minuto **e** hora, e ao bloquear chama `rate_limit_registrar(...)`, que grava em `rate_limit_logs` (`was_blocked = true`). Aplicado nas 5 funções: `ai-coach`, `trail-recommendations`, `competency-alerts`, `churn-prediction`, `generate-quiz-questions`.
- O switch "Ativo" passou a mudar comportamento: `is_active = false` ⇒ a função não é limitada; `applies_to_anonymous = false` ⇒ visitante sem JWT passa direto. O cache da regra é de 60s (`limparCacheDeRegras()` para testes).
- `rate_limit_logs` = **0** ainda: só grava evento **bloqueado**, e nenhum limite estourou em produção depois da aplicação. A linha de verificação do produtor (`rate_limit_registrar` com `user_agent = 'verificacao-produtor'`) foi inserida, conferida e removida em 2026-12-12 — caminho de escrita provado.
- **`block_duration_minutes` não é consumido** pela guarda: ela responde 429 com `Retry-After` da janela e não bloqueia IP em `blocked_ips`. Documentado aqui para não parecer que existe.
- **Regras de `/auth/*` continuam informativas**: Login (`/auth/*`), Password Reset (`/auth/recovery`) e 2FA Verify (`/auth/2fa/*`) rodam no GoTrue, fora do alcance das Edge Functions deste repositório — nenhuma camada nossa intercepta `/auth`. Cadastrar/ligar essas três não muda comportamento.
- ~~Enforcement existiria em edge (`send-rate-limit-alert`, `cleanup-rate-limit-logs`)~~ — essas duas
  funções **não existem** (`ls supabase/functions` → 22 diretórios, nenhum com esses nomes; `grep -rn`
  em `src/` → 0). O produtor real é a guarda compartilhada, não uma edge function.

**5. Audit logs / session logs / alertas — 🟨 → sem dado**
- ~~`security_alerts` = 0~~ **Medido em 2026-12-13: 1 linha**, e ela é um alerta de teste já resolvido — não há alerta real, então o painel segue sem conteúdo de produção e o realtime nunca disparou. → `SecurityAlertsPanel.tsx` e `AlertHeatmap.tsx` sempre vazios; o realtime `INSERT` (`SecurityAlertsPanel.tsx:75-94`) nunca dispara.
- ~~`session_logs` = 0 → `SessionsPanel.tsx` sempre vazio~~ → ✅ **Corrigido em 2026-12-12 (PR #734)**: `detect-new-device` insere linha a cada login — caminho de escrita verificado em produção (insert como `service_role` aceito; edge chamada em 2026-12-13 com sessao real gravou a linha, 0 -> 1). **Tabela em 0 até o teste de 2026-12-13**: falta um login real pelo app, não código. "Encerrar Todas" (`:75-95`) ainda só marca flag — limitação do Supabase auth documentada em `SessionsPanel.tsx:197`.
- `audit_logs` = **4** (medido 2026-12-12; a contagem anterior registrada aqui, 0, estava desatualizada) → consumido por `pages/AuditLogs.tsx`, `pages/RealTimeAnalytics.tsx`, `components/profile/ProfileActivityTimeline.tsx` e `components/audit/AuditEntityHistoryDialog.tsx`. A lacuna tinha causa: a policy de INSERT só aceita `user_id = auth.uid()` e o serviço gravava o alvo do evento — corrigido em `auditService.log` (ator da sessão em `user_id`, alvo em `metadata.subject_user_id`).
- `login_attempts` = 1.312 → alimentado por `useLoginLockout`; **as linhas recentes são de sondagem automatizada** (`nao.existe.*@taskgifts.internal`, medido 2026-12-12), então o painel mostra tentativas do monitor, não de pessoas.

**6. Devices / new-device alerts — 🟨 → sem dado**
- UI: `security/DevicesPanel.tsx` + bloco "Acessos Recentes de Novos Dispositivos" em `SecurityOverviewTab.tsx:121-139`.
- Tabelas: `user_devices`, `new_device_alerts` (`hooks/useDeviceDetection.ts:124,139,155,167,182`).
- **Ambas = 0** → nenhum dispositivo rastreado, nenhum alerta. `SecurityOverviewTab.tsx:62` exibe "0 registrados" como se fosse estado saudável.

---

## Mobile / Effects / Acessibilidade

### `mobile/` (15 arquivos, 2.011 linhas)

| Arquivo | Consumidores (grep, exclui stories) | Estado | Cls |
|---|---|---|---|
| `MobileBottomNav.tsx` (376) | `App.tsx`, `pages/Index.tsx`, `MobilePageLayout.tsx:12` | Nav + bottom sheet arrastável. ~~Rotas hardcoded (`:15-31`) sem checagem de permissão — "Painel Admin" `/admin` (`:29`) aparece para todo usuário~~ **Corrigido**: as abas vêm do manifesto (`mainNavItems` = `rotasDaBarraInferior()`, `lib/routes.ts:295-299`), e as **5** rotas com `bottomNav: true` (`/leagues`, `/loja`, `/goals`, `/quiz`, `/feed`) não têm `minRole` — nenhuma delas é admin. `/admin` não está na barra (`grep '"/admin"' MobileBottomNav.tsx` → 0). ~~Dot de notificação sempre visível~~ **Corrigido**: `{unreadCount > 0 && ...}` (`:353-360`) | ✅ |
| `MobilePageLayout.tsx` (208) | 14 páginas (`Profile`, `SocialFeed`, `Leagues`, `DailyQuiz`, …) | Layout mobile completo. `PullToRefresh` faz `window.location.reload()` (`:184`) com comentário `"Simple reload for now"` — refresh não-granular | 🟨 |
| `PullToRefresh.tsx` (126) | `components/navigation/PageShell.tsx`, `MobilePageLayout.tsx:10` | Funcional, com háptico | ✅ |
| `ScrollToTopFAB.tsx` (65) | `App.tsx`, `MobilePageLayout.tsx:13` | Funcional | ✅ |
| `NetworkStatusBar.tsx` (74) | `App.tsx` | Funcional via `useNetworkPendingIndicator` | ✅ |
| `SwipeableCard.tsx` (187) | **só stories** | Componente completo, sem uso em produção | ⬛ |
| `SwipeableListItem.tsx` (163) | **só stories** | Idem | ⬛ |
| `GestureHandler.tsx` (206) | `TrailDependencyTree.tsx:14` | Pinch implementado (`:67-98`, handlers `:185-190`) e ligado ao zoom por gesto da árvore de dependências — PR #764 (`90317c08`) | ✅ |
| `LazyImage.tsx` (156) | **NENHUM** | Órfão. Com `nativeLazy=true` (default) o IntersectionObserver é curto-circuitado (`:53-56`). **Decisão 2026-12-14: superado, não ligar.** O alvo real é `RewardCard.tsx:117-127`, que já usa `loading="lazy" decoding="async" width/height` nativo (o browser decide; 64 cards em `Shop.tsx:406` sem custo de JS) | ⬛ |
| `MobileSkeleton.tsx` (145) | **NENHUM** (6 presets exportados) | Órfão completo — `ui/skeleton.tsx` cobre o caso | ⬛ |
| `SwipeablePage.tsx` (92) | **NENHUM** | Órfão; `MobilePageLayout` reimplementou o swipe-back inline (`:72-107`) | ⬛ |
| `MobileHidingHeader.tsx` (88) | `MobilePageLayout.tsx:120` (`position="fixed"`) | **Ligado em 2026-12-14**: o cabeçalho do fluxo mobile esconde ao rolar para baixo e volta ao rolar para cima (`animate y: -100%`), sempre visível no topo da página. `position`/`surfaceClassName` foram adicionados para substituir o `<header>` inline do layout sem mudar fundo, borda ou gradiente das 20 telas. Guarda em `test/mobileHeaderEsconde261214.test.tsx` (3 casos, provado falhar contra o código anterior) | ✅ |
| `MobileInput.tsx` (51) | **NENHUM** | Órfão. **Decisão 2026-12-14: superado.** Os campos de autenticação já setam `autoComplete` (`auth/AuthFormContent.tsx:120` `"name"`, `:134` `"email"`, `:147` `"current-password"`/`"new-password"`) e `ui/input.tsx` já traz `text-base` (anti-zoom iOS); a única lacuna é `inputMode`, que não muda teclado de senha | ⬛ |
| `HapticWrapper.tsx` (68) | **NENHUM** | `withHapticFeedback` e `useHapticClick` sem nenhum consumidor | ⬛ |
| `index.ts` (23) | ✅ 15 arquivos | Barrel real: `App.tsx:19`, `navigation/ScrollToTopFABDaRota.tsx:3` e 13 páginas importam `@/components/mobile` | ✅ |

**Resumo mobile: 7 ✅ / 1 🟨 / 0 🟦 / 7 ⬛** (recontado em 2026-12-14: `MobileHidingHeader` subiu a ✅ ao ser ligado no `MobilePageLayout`; `GestureHandler` e o barrel `index.ts` subiram em 2026-12-13; `MobilePageLayout` segue 🟨 pelo `window.location.reload()`). Órfãos somam **862 linhas** (`SwipeableCard` 187, `SwipeableListItem` 163, `LazyImage` 156, `MobileSkeleton` 145, `SwipeablePage` 92, `HapticWrapper` 68, `MobileInput` 51) — 43% do diretório. **Nenhum arquivo foi apagado**: os 7 restantes têm decisão registrada na tabela.

**Redundância provada (não apagar sem revisar esta nota):** `MobileSkeleton` — os 7 presets não têm consumidor e `ui/skeleton.tsx` exporta `SkeletonText`, `SkeletonAvatar`, `SkeletonCard`, `SkeletonStatCard`, `SkeletonTable`, `SkeletonList` e `SkeletonChart`; `HapticWrapper` — `useHaptics`/`useHapticFeedback` já tem 30 chamadores e `HapticWrapper` só reexporta o hook; `SwipeablePage` — `MobilePageLayout:73` usa `useSwipeBack` com `isSwiping`/`progress` (`:196-199`); `SwipeableCard`/`SwipeableListItem` — não existe swipe-action em lista no produto (`grep "onSwipe|swipeLeft" src` só acha o próprio `GestureHandler`).

### `effects/` (8 arquivos, 1.883 linhas)

Todos têm consumidor. Em 2026-12-14 as duas animações que chamavam `Math.random()` **durante o render** (`AchievementSystem.tsx` no toast lendário e na explosão de nível, `effects/MiniConfetti.tsx` no estilo e na `transition` das partículas) passaram a usar valores estáveis — `AchievementSystem` com leque/círculo determinístico por índice, `MiniConfetti` com `duration`/`round` na partícula. As 4 warnings `react-hooks/purity` desses arquivos sumiram (restam 2 estruturais: barrel `react-refresh` e o `setState` do `MiniConfetti`), e o efeito visual pretendido é o mesmo. `Math.random()` presente é **puramente cosmético** (posição/velocidade de partículas), não decide recompensa:

| Arquivo | Consumidor | Observação | Cls |
|---|---|---|---|
| `AnimatedLevelIndicator.tsx` (277) | `components/StatsGrid.tsx` | Som via `useSoundEffects`; guard `hasPlayedSound` | ✅ |
| `AnimatedTrophyIndicator.tsx` (261) | `StatsGrid.tsx` | Idem | ✅ |
| `AnimatedCoinsIndicator.tsx` (238) | `StatsGrid.tsx` | Idem. Não aceita `playSound` (dispara sempre que `coins>=100`, `:17`) — inconsistente com os irmãos | ✅ |
| `AnimatedFireIndicator.tsx` (225) | `StatsGrid.tsx` | Idem | ✅ |
| `AnimatedXPParticles.tsx` (159) | `StatsGrid.tsx` | 6× `Math.random()` cosmético | ✅ |
| `MiniConfetti.tsx` (204) | `StatsGrid.tsx` | 8× `Math.random()` **na criação das partículas** (cosmético); `:167` chamava `Math.random()` **dentro do `style` de render** (borda 50%/2px) → valor mudava a cada re-render. **Corrigido em 2026-12-14:** `round` e `duration` passaram a ser campos da partícula (`createParticles`), então o estilo é estável entre renders; regressão em `src/test/animacoesDeterministicas261214.test.tsx` (falha com o código antigo, passa com o novo) | ✅ |
| `ComboExplosion.tsx` (225) | `components/ComboIndicator.tsx` | Também exporta `ComboShockwave` (`:197`) — **sem consumidor** | ✅ (parcial: 1 export morto) |
| `WeeklyChallengeVictory.tsx` (294) | `components/WeeklyChallengeCard.tsx` | `canvas-confetti` em 4 rajadas | ✅ |

### `accessibility/` (5 arquivos, 558 linhas)

| Arquivo | Consumidores | Estado | Cls |
|---|---|---|---|
| `AccessibilityProvider.tsx` (175) | **montado** em `components/Providers.tsx:11,43` | Contexto real: persiste em `localStorage['accessibility-settings']` e aplica `reduce-motion`/`high-contrast`/`font-large`/`focus-visible-enabled`/`screen-reader-mode` no `<html>` (`:126-166`). ~~`screenReaderMode` e `hapticsEnabled` são gravados mas nunca aplicados~~ — **Revalidado 2026-12-13**: `hapticsEnabled` **é** aplicado, e fora do provider: `useHaptics.ts:41-42` lê a mesma chave de `localStorage` e `:59` curto-circuita quando `false`. Resta só um resíduo: `screenReaderMode` adiciona a classe `screen-reader-mode` (`:161-165`) mas **nenhuma regra CSS define essa classe** (`grep -rn screen-reader-mode src/**/*.css` → 0; `styles/accessibility.css` cobre só reduce-motion, high-contrast, font-large/larger, focus-visible, skip-links, sr-only) e o painel não tem mais o Switch, removido conforme `docs/planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md:4562`. Campo vestigial, sem efeito e sem consumidor. **Resolvido em 2026-12-13 (PR #770)**: `styles/accessibility.css:16-37` passou a definir `.screen-reader-mode` (expande os rotulos `.sr-only` na tela e pausa animacoes decorativas) e o painel voltou a oferecer o controle ("Modo leitor de tela" em `AccessibilitySettings.tsx:76-82`); `src/test/modoLeitorDeTela.test.ts` guarda a regra | ✅ |
| `SkipLinks.tsx` (56) | `App.tsx:10,320` | Montado e funcional. **Revalidado 2026-12-13**: os 3 alvos existem — `#main-content` (`PageShell.tsx:216`, `CertificateVerify.tsx:74`, `NotFound.tsx:65`), `#main-nav` (`AppSidebar.tsx:31`) e `#search-input` (`GlobalSearch.tsx:326`); `src/test/skipLinksAlvos.test.tsx` guarda o contrato | ✅ |
| `AccessibilitySettings.tsx` (201) | ~~**só `index.ts` e `stories/`**~~ — **Revalidado em 2026-12-12**: importado em `pages/Profile.tsx:19` e montado em `:305-306` dentro de `<div id="acessibilidade" className="scroll-mt-24">` + `SectionErrorBoundary` | ~~sem rota/página no app~~ — acessível em `/profile`, bloco "Acessibilidade". **Revalidado 2026-12-13**: o painel expõe 7 controles — `reducedMotion`, `highContrast`, `fontSize`, `focusVisible`, `hapticsEnabled` (`:100`), `gestosDeVoltar` e `atalhosDeTeclado` — todos com efeito real (`useHaptics.ts:59`, `lib/preferenciasDeApoio`); ~~falta o toggle de `hapticsEnabled`~~ **já está lá** | ✅ |
| `FocusTrap.tsx` (122) | **3 dialogs** (`ui/dialog.tsx:7,95`, `ui/alert-dialog.tsx:7,66`, `ui/sheet.tsx:8,83`) + `accessibility/index.ts:3` | Focus trap completo, **em uso**: envolve o conteúdo de `DialogContent`/`AlertDialogContent`/`SheetContent`, com `initialFocus` nos dois primeiros | ✅ |
| `index.ts` (4) | `App.tsx:10`, `Providers.tsx:11`, `shop/__tests__/…` | Barrel usado | ✅ |

---

## UI primitives (altitude)

67 arquivos, 9.656 linhas. Classificação por origem:

**shadcn/ui padrão (49)** — `accordion, alert, alert-dialog, aspect-ratio, avatar, badge, breadcrumb, button, calendar, card, carousel, chart, checkbox, collapsible, command, context-menu, dialog, drawer, dropdown-menu, form, hover-card, input, input-otp, label, menubar, navigation-menu, pagination, popover, progress, radio-group, resizable, scroll-area, select, separator, sheet, sidebar, slider, sonner, switch, table, tabs, textarea, toast, toaster, toggle, toggle-group, tooltip, use-toast`
Ressalva: `skeleton.tsx` (700 ln, 36 exports) e `sidebar.tsx` (643 ln) estão listados como shadcn mas o primeiro foi **massivamente estendido** (ver abaixo).

**Customizados / não-shadcn (18):**

| Arquivo | ln | Consumidores | Nota | Cls |
|---|---|---|---|---|
| `skeleton.tsx` | 700 | 153 | shadcn base (~15 ln) + **36 variantes de domínio** (`SkeletonDuel`, `SkeletonKudos`, `SkeletonMission`, `SkeletonCertification`…). Muito usado | ✅ |
| `micro-interactions.tsx` | 466 | `LeagueCard.tsx:13` (`AnimatedNumber` no XP semanal) | 12 exports (`Ripple`, `PressableButton`, `HeartLike`, `AnimatedNumber`, `FloatingReward`, `AnimatedProgress`, `Shakeable`, `BounceIn`, `GlowPulse`, `StaggerContainer`, `StaggerItem`, `useRipple`). `AnimatedNumber` deixou de ser orfao: mostra o `weekly_xp` do card da liga com a entrada animada e mantem o mesmo `formatNumber` do resto da tela. Os demais exports seguem sem consumidor porque nao ha dado real (buff/micro-quest/desafio de equipe) — ver as linhas de `power-ups`, `micro-quest-card`, `team-challenges` e `weekly-goals-tracker` | 🟨 |
| `loading-state.tsx` | 395 | 2 (`admin/MoodAnalytics`, `quiz/QuizDailyRanking`) + reexport em `states.ts` | Subutilizado | 🟨 |
| `daily-challenges.tsx` | 343 | **0** (remontado fora do dashboard) | `sampleChallenges` removido; props agora obrigatorias. Nao e montado porque `AutoChallengesWidget` ja lista a mesma tabela `user_challenges` e credita XP/moedas automaticamente — dois resgates pagariam o mesmo desafio | ⬛ |
| `power-ups.tsx` | 321 | **0** | `defaultPowerUps` e `userCoins = 500` removidos; props obrigatorias. Nao e montado porque a unica fonte real (`shop_rewards`) ja aparece em `RewardsShop`, sem categoria de buff | ⬛ |
| `gamified-toast.tsx` | 336 | `contexts/GamificationContext.tsx` | Em uso | ✅ |
| `team-challenges.tsx` | 288 | **0** | `defaultChallenges` removido; props obrigatorias. Nao e montado: nao existe tabela de desafio em equipe, e `TeamChallengesLazy` (duelos 1v1) ocupa o espaco | ⬛ |
| `weekly-goals-tracker.tsx` | 292 | **0** | `defaultGoals` e `daysRemaining = 3` removidos; props obrigatorias. Nao e montado porque `GoalsWidget` ja mostra as metas reais com edicao | ⬛ |
| `level-up-celebration.tsx` | 326 | `contexts/GamificationContext.tsx` | Em uso; `Math.random()` cosmético | ✅ |
| `lucky-drop.tsx` | 344 | `DashboardLeftColumn.tsx:30` (`LuckyDropTrigger`) | ✅ Sorteio, valor e limite (3/dia) decididos por `open_lucky_drop` (`20261237060000_lucky_drop_no_servidor.sql`); trigger mostra aberturas restantes e o crédito entra no perfil durante a abertura. **Auditado 2026-12-11**: `lucky_drop_rewards()` e `lucky_drop_limite_diario()` concedidas a `authenticated` — sem risco: retornam apenas catálogo de pesos (probabilidades públicas, não o prêmio sorteado); `random()` server-side dentro de `open_lucky_drop` garante que o cliente não pode prever o resultado. | ✅ |
| `micro-quest-card.tsx` | 269 | **0** | `sampleMicroQuests` removido; props obrigatorias. Nao e montado: nao existe tabela de micro-quest, e `DailyQuestsLazy` cobre as missoes do dia | ⬛ |
| `daily-login-bonus.tsx` | 291 | `DashboardLeftColumn.tsx` | Montado com `useBonusDiarioDoDashboard` (`hooks/useWidgetsDoDashboard.ts`): slots pagos vem de `attendance_records`, XP de `attendance_settings.xp_punctual_checkin`, botao chama o check-in real | ✅ |
| `streak-tracker.tsx` | 266 | `DashboardRightColumn.tsx` e `DashboardHeader.tsx:220` | Montado com `useStreakDoDashboard`: `profiles.streak`/`best_streak`, atividade semanal de `attendance_records`; header passa `perfilAtual?.streak ?? 0` | ✅ |

| `command-trigger.tsx` | 241 | `App.tsx`, `dashboard/DashboardHeader.tsx` | Em uso. `FloatingCommandHint` (`:161`) sem consumidor | ✅ |
| `responsive-dialog.tsx` | 211 | 2 (`PeerRecognition.tsx:14`, `test/dialogRolagem.test.tsx:20`) | ~~**0**~~ **Errata 2026-12-13**: `PeerRecognition` usa `ResponsiveDialog*`; o teste cobre a rolagem do sheet | ✅ |
| `empty-state.tsx` | 128 | 14 | Bem adotado | ✅ |
| `spinner.tsx` | 52 | **60** | ~~Órfão~~ **Errata 2026-12-13**: é o padrão de loading do app (`auth/`, `trails/`, `shop-admin/`, `manager/`, `push/`, `luckywheel/`…) | ✅ |
| `all-select-item.tsx` | 15 | 9 | Em uso | ✅ |
| `states.ts` | 9 | 2 (`pages/Feedback.tsx`, `feedback/FeedbackSummaryCard.tsx`) | Barrel de reexport quase morto | 🟦 |

### Órfãos em `ui/` — ZERO importadores no repo inteiro (incl. stories e testes)

Medido em 2026-12-13 com `grep -rn "components/ui/<nome>[\"']" src tests stories` excluindo o próprio arquivo (o mesmo padrão usado em `mobile/`). Resultado: **6 órfãos**, não 12 — `pagination` (1: `audit/AuditTable.tsx:11`), `micro-interactions` (1: `LeagueCard.tsx:13`), `responsive-dialog` (2), `spinner` (60) e `resizable` (2, incl. `test/uiLibraryContracts.test.tsx:7`) **têm importadores**; a lista anterior estava errada.

1. `ui/aspect-ratio.tsx` (5 ln) — shadcn
2. `ui/carousel.tsx` (224) — shadcn
3. `ui/context-menu.tsx` (178) — shadcn
4. `ui/hover-card.tsx` (27) — shadcn
5. `ui/menubar.tsx` (207) — shadcn
6. `ui/navigation-menu.tsx` (120) — shadcn
7. **`ui/sidebar.tsx` (643)** — shadcn; o app usa `components/sidebar/` (dir próprio) via `components/AppSidebar.tsx:11`
8. ~~`ui/use-toast.ts`~~ — **não existe** no repo (`ls src/components/ui | grep toast` → `toast.tsx`, `toaster.tsx`, `gamified-toast.tsx`).

**Total morto em `ui/`: 1.404 linhas (≈15% do diretório)** — recalibrado em 2026-12-13 (antes: "~2.259 linhas/23%", inflado pelos 4 falsos órfãos).

---

## Achados graves

### 1. ~~🔴 Bypass completo do 2FA no login (código, não configuração)~~ ✅ **CORRIGIDO — PR #746 (2026-12-12)**

> **Veredito (2026-12-13):** o achado era real e foi fechado. `services/twoFactorService.ts` foi reescrito
> para falar **só** com RPCs (`two_factor_begin_setup`, `two_factor_confirm_setup`, `two_factor_verify`,
> `two_factor_status`, `two_factor_disable`), todas `SECURITY DEFINER` na migração
> `supabase/migrations/20261250000000_two_factor_no_servidor.sql`. O TOTP é recalculado no banco
> (`hmac(segredo, contador, 'sha256')`), então o navegador nunca recebe `totp_secret`; backup codes são
> derivados por SHA-256 e o único consumidor da tabela é a função do servidor (`REVOKE ALL` de
> `authenticated`, `GRANT SELECT` por coluna apenas dos campos de estado). `verifyToken` é fail-closed:
> erro de rede ou de RPC reprova o login em vez de liberá-lo. Validado em produção com `BEGIN … ROLLBACK`
> (RFC 6238 bateu, `disable()` sem código devolve `reauth_required`, lockout devolve `locked`) e com a
> suíte inteira verde (567 arquivos / 5412 testes). O texto abaixo fica como registro do defeito original.
> **Pendência:** a migração é DDL e aguarda aplicação em produção pelo dono — enquanto não for aplicada,
> o comportamento em produção é o antigo.

`pages/Auth.tsx:185` chama `supabase.auth.signOut()` antes de exibir a tela de verificação. `services/twoFactorService.ts:138-146`:
```ts
const { data, error } = await supabase.from("user_two_factor")
  .select("totp_secret, backup_codes, is_enabled").eq("user_id", userId).single();
if (error || !data?.is_enabled) {
  return true; // 2FA not enabled, allow access
}
```
Nesse ponto o cliente é `anon`. A RLS de SELECT é `TO authenticated USING (auth.uid() = user_id)` (`supabase/migrations/20251231024756_983ec7a4-23bf-410d-b0f6-9d33d9a60fbc.sql:17-20`) → a query nunca retorna a linha → **`verifyToken` retorna `true` para qualquer código**, e `Auth.tsx:216` conclui o login. A UI (`TwoFactorSetup.tsx:112-122` "Ativado", `SecurityOverviewTab.tsx:55-57` "MFA Ativado") afirma proteção que não existe. Só não está sendo explorado porque `user_two_factor` tem **0 linhas** — o branch nunca é alcançado hoje.
*Agravantes:* `totp_secret` e `backup_codes` gravados em texto puro (`twoFactorService.ts:72-73,84-86`); backup codes gerados com `Math.random()` (`:26-33`).

### 2. ~~🔴 WebAuthn sem verificação criptográfica de assinatura~~ ✅ **CORRIGIDO (verificado em 2026-12-13)**

> **Veredito:** o `authenticate` client-side descrito abaixo não existe mais. `services/webauthnService.ts:301-380`
> agora faz o fluxo em duas chamadas à edge `passkey-auth` — `{action:"options"}` devolve challenge/rpId
> (challenge de 32 bytes gerado com `crypto.getRandomValues` em `passkey-auth/index.ts:235`) e
> `{action:"verify"}` envia `credentialId`, `authenticatorData`, `clientDataJSON` e `signature`; o servidor
> valida a asserção com `verifyAssertion` (`passkey-auth/index.ts:337-342`) e só então devolve `tokenHash`,
> consumido por `supabase.auth.verifyOtp`. O challenge é de uso único e o `verify` recusa passkey de outra
> conta. Se a edge não estiver disponível, `isFunctionDeployed("passkey-auth")` reprova o login — não há
> caminho client-side que devolva `success`. Texto abaixo mantido como registro.
`services/webauthnService.ts:271-345` (`authenticate`): busca a credencial pelo `credential_id`, checa o contador (`:314-319`) e **retorna `success: true` com o `user_id`** — sem nunca verificar `response.signature` contra `credential.public_key`, e sem comparar o `challenge` do `clientDataJSON` (parseado em `:311`, descartado). Qualquer cliente que conheça um `credential_id` válido obteria `success`. Isso não é explorável hoje por dois acidentes: `webauthn_credentials` = 0 e `auth/PasskeyLogin.tsx:39-46` exige uma sessão Supabase pré-existente (tornando o fluxo inoperante). `security/PasskeysPanel.tsx:260-261` anuncia ao usuário "Mais seguro que senhas tradicionais / Não pode ser roubado por phishing".

### 3. 🟠 IP whitelist / geo-blocking — desligados por configuração, não por fail-open
- **Cliente:** `lib/ipAccess.ts:32-54` é o único caminho de consulta (`Auth.tsx:46-58`, `IpAccessGuard`). Indisponibilidade ⇒ libera (`:12-17`) **com telemetria obrigatória** (`logger.apiError` com `requestId` em `:42-46` e `:51`) — decisão consciente documentada, não fail-open acidental. `verify-ip` está na allowlist compilada de produção (STATUS no topo deste doc), então o caminho de rede é executado.
- **Servidor:** `supabase/functions/verify-ip/index.ts:33-58` é **fail-closed**: erro de contagem ⇒ `allowed: false` + HTTP 503 + `ip_access_logs`. Apenas whitelist vazia libera (`whitelist_empty`), coerente com "recurso desligado".
- Tabelas, medidas em 2026-12-12: `ip_whitelist` = 0, `blocked_ips` = 0, `geo_blocking_rules` = 0, `geo_access_logs` = 0, `ip_access_logs` = 5 (todas com `reason='whitelist_check_error'`, de 2026-11-21/22 — a tabela só registra **falha**, não acesso permitido). ~~`geo_allowed_countries` = 0~~ **falso**: tem **10 países ativos** (`AR, BR, CL, CO, MX, PE, PT, PY, US, UY`) desde a migration de 2026-08.
- Consequência: `auth/AuthScreens.tsx:43-92` (`IpBlockedScreen`) só aparece com whitelist ativa — hoje inalcançável por **configuração**, não por defeito. Restrição por IP é um recurso opcional que o admin liga em `components/admin/IpWhitelistManager.tsx`, que comunica corretamente o estado (nenhum IP cadastrado).
- **Geo-blocking era trabalho parcial (corrigido em 2026-12-12, PR #789).** O banco tinha a regra completa (`geo_settings`, 10 países, `is_country_allowed` e `log_geo_access`, ambas `SECURITY DEFINER` e com `anon` revogado na `20261263000000`), mas **nenhuma camada consultava**: `grep -rn "geo_settings\|is_country_allowed" src/ supabase/functions/` retornava só `src/integrations/supabase/types.ts`, e `geo_access_logs`/`is_country_allowed` nunca tinham sido usadas — ligar `is_enabled` não mudava nada. Agora `_shared/geoBlock.ts` lê `cf-ipcountry` (mesmo modelo de confiança de `_shared/clientIp.ts`) e `verify-ip` aplica a RPC **depois da blocklist e antes do "whitelist vazia"**. Prova ao vivo: com `is_enabled=true` e `BR` fora da allowlist, `verify-ip` respondeu `403 {"reason":"country_blocked"}` e gravou `geo_access_logs` + `ip_access_logs` (`reason='pais_nao_permitido'`); configuração restaurada em seguida (`is_enabled=false`).
- **UI entregue em 2026-12-12 (PR #791).** A aba **Países** de `admin/IpWhitelistManager.tsx` agora monta `admin/GeoBlockingManager.tsx`, que edita `geo_settings` (as três chaves, com aviso explícito quando o bloqueio está desligado), lista/liga/desliga/remove países de `geo_allowed_countries` e mostra os últimos acessos de `geo_access_logs`. Estados de carregando, erro de leitura, lista vazia e histórico vazio são todos renderizados; nenhum dado mock — a tela lê as tabelas reais, cujas policies já restringem escrita a `admin`. Regressão em `src/test/geoBlockingAdmin.test.tsx` (5 casos).
- **Antes de ligar em produção:** o proxy precisa enviar `cf-ipcountry`; sem o header o país é desconhecido e a decisão passa a depender de `block_unknown_countries` — por isso a chave "Bloquear países não identificados" vem sozinha na tela.

### 4. 🟠 Dashboard de segurança comunica "protegido" a partir de tabelas vazias
~~`security/SecurityOverviewTab.tsx:111-116` renderiza "Sua conta está bem protegida!" quando `!stats?.unresolved_alerts` e não há dispositivos não-confiáveis, satisfeito por ausência de telemetria.~~ ✅ **Parcialmente obsoleto, confirmado em 2026-12-11**: a condição atual (`:150`) exige `is2FAEnabled && hasPasskeys && (sem dispositivo não-confiável) && !stats?.unresolved_alerts` — não aparece mais só por tabelas vazias, exige que o usuário tenha configurado MFA e passkey de verdade. Os 5 cards de métricas (`rate_limit_violations`, `blocked_ips`, `failed_logins` etc.) continuam mostrando `0` sem diferenciar "zero eventos" de "zero telemetria" — **corrigido em 2026-12-13**: `SecurityDashboard.tsx:55` passou a expor `isError` como `statsError`; `SecurityOverviewTab` mostra "Indisponível" nos cartões de sessões/alertas e `—` nos 5 cards quando `statsError || !stats`, mantendo o zero real quando a RPC respondeu (teste `src/test/securityOverviewTelemetria.test.tsx`). Sub-achados corrigidos em 2026-12-12: ~~`SecurityNotificationsToggle` assina canais incondicionalmente~~ → corrigido via PR #733 (`getSecurityNotificationPrefs()` verificado a cada evento); ~~`session_logs` = 0, tabela nunca populada~~ → corrigido via PR #734 (`detect-new-device/index.ts:48-61` insere linha a cada login). Limitação remanescente: "Encerrar Sessão" não revoga JWT (limitação do Supabase auth; aviso já exibido em `SessionsPanel.tsx:197`).
~~Somado: `SecurityNotificationsToggle.tsx` — os 4 switches gravavam em `localStorage['security-notification-prefs']` que nenhum outro arquivo lia; `useSecurityPushNotifications.ts` assinava os 4 canais incondicionalmente.~~ ✅ **Corrigido em 2026-12-11** (PR deste achado): criado `src/lib/securityNotificationPrefs.ts` (chave/tipo/defaults compartilhados); `useSecurityPushNotifications.ts` agora lê a preferência a cada evento recebido (`security-alerts-push`, `device-alerts-push`, `blocked-ips-push`, `login-attempts-push`) e só notifica/mostra toast se a categoria estiver ligada. Teste de regressão: `src/test/securityNotificationPrefsGating.test.ts`.
E `SessionsPanel.tsx:56-62,77-84` "encerra" sessões apenas marcando `is_active=false` — **não revoga JWT**. ✅ **Investigado em 2026-12-12 (PR #753)**: não é bug de implementação — a API pública do Supabase Auth **não oferece** revogação de sessão de terceiro (`auth.admin.signOut` atua sobre o JWT da própria sessão; não existe rota de logout por usuário). `session_logs.is_active` é registro de auditoria e nenhum middleware o consome, então revogar de fato exigiria validação de sessão a cada request (mudança de arquitetura). A UI passou a dizer o efeito real ("marcada como encerrada no registro", `aria-label` e diálogo reescritos) e o rodapé já explicava a limitação (`SessionsPanel.tsx:196-198`).

### 5. ✅ Dashboard não renderiza mais gamificação fictícia
Os sete widgets montados sem props tinham defaults hardcoded e nenhum toca o Supabase. Estado atual:
- `DashboardLeftColumn.tsx` — `<DailyLoginBonus />` recebe `useBonusDiarioDoDashboard` (ponto real); `<MicroQuestsList />`, `<PowerUps />` e `<TeamChallengesNew />` **saíram do dashboard** e tiveram os arrays de exemplo removidos (props obrigatórias), por duplicarem `DailyQuests`, `RewardsShop` e `TeamChallengesLazy` ou por não existir tabela de origem
- `DashboardRightColumn.tsx` — `<StreakTracker data={useStreakDoDashboard()} />` (perfil + ponto); `<DailyChallengesWidget />` e `<WeeklyGoalsTracker />` saíram do dashboard pelos mesmos motivos (`AutoChallengesWidget` e `GoalsWidget` já cobrem)
- `DashboardHeader.tsx:220` — `<MiniStreakTracker streak={perfilAtual?.streak ?? 0} />`, valor real
- ~~**Continua fictício**: `DashboardLeftColumn.tsx:30` `<LuckyDropTrigger />` → sorteio client-side `Math.random()` (`ui/lucky-drop.tsx:61-75`) e `handleClaim` **com corpo vazio** (`:260-263`) — recompensa nunca persistida~~ ✅ **CORRIGIDO (verificado em 2026-12-13)**: `ui/lucky-drop.tsx:44` documenta e usa o servidor — o prêmio vem de `open_lucky_drop` (migrações `20261237060000_lucky_drop_no_servidor.sql` e `20261246010000_lucky_drop_catalogo_privado.sql`); XP/moedas entram no perfil pela transação do banco e `lucky_drop_claims` guarda o resgate. Nada do sorteio é decidido no navegador.

### Menções honrosas (não entram no top 5)
- ~~**`security/ReauthProvider.tsx` (244 ln) nunca montado**~~ — **Revalidado 2026-12-11**: montado em `components/Providers.tsx:121-133`; `requireReauth` chamado em `TwoFactorSetup.tsx:428`. Código funcional e integrado.
- **`components/security/index.ts` tem zero importadores** — o barrel é morto; os 11 componentes que ele reexporta têm importador direto (revalidado 2026-12-12: `grep 'from "@/components/security"'` em `src/` ⇒ 0, e cada um dos 11 tem ≥1 import por caminho direto).
- ~~**`auth/PasskeyLogin` (95 ln) código morto**~~ — **Revalidado em 2026-12-13**: montado em `pages/Auth.tsx:361` (`<PasskeyLogin defaultEmail={email} onSuccess={...} />`, dentro do fluxo de login), com teste que o mocka (`src/test/auth2faFailClosed.test.tsx:46`). Não é órfão.
- ~~**`accessibility/AccessibilitySettings.tsx` sem rota**~~ — **Revalidado em 2026-12-12**: montado em `pages/Profile.tsx:305-306` (`id="acessibilidade"`, `scroll-mt-24`, dentro de `SectionErrorBoundary`). Alcançável em `/profile`; não é órfão.
- ~~**~3.150 linhas mortas no meu escopo**: ~2.259 em `ui/` (12 órfãos) + ~750 em `mobile/` (7 órfãos) + `ReauthProvider` (244) + `PasskeyLogin` (95) + `FocusTrap` (122) + `AccessibilitySettings` (201).~~ **Correção (2026-12-11): `ReauthProvider` (244 ln) não é mais código morto** (ver acima) — total revisado para **~2.906 linhas mortas**: ~2.259 em `ui/` + ~750 em `mobile/` + `PasskeyLogin` (95) + `FocusTrap` (122) + ~~`AccessibilitySettings` (201)~~ **−201 em 2026-12-12: montado em `Profile.tsx`**, total atualizado para **~2.705 linhas**; **−95 em 2026-12-13: `PasskeyLogin` montado em `Auth.tsx:361`**; **−122 em 2026-12-14: `FocusTrap` não é mais código morto** — está montado nos três overlays base (`ui/dialog.tsx:7,95`, `ui/alert-dialog.tsx:7,66`, `ui/sheet.tsx:8,83`; ver a tabela de altitude na linha 917) e a regressão vive em `src/test/focusTrapNosOverlays.test.tsx`. Do mesmo lote, `GestureHandler` (206 ln) passou a ser usado por `TrailDependencyTree.tsx:14,398` com teste `gestureHandlerPinch.test.tsx`. A contagem por diretório vigente é a da tabela de classificação abaixo — este parágrafo fica como histórico das revisões, para não repetir números que já foram corrigidos duas vezes.

- **A matriz de permissões não governa nenhum acesso (revalidado em 2026-12-13)** — o banco tem 44 permissões, 5 papéis e 85 vínculos `role_permissions` (Administrador 44/44, Gestor 29, Colaborador 12), mas nada lê essa tabela para decidir acesso:
  - **Front**: 38 consumidores de `useRBAC()` em `src/` e nenhum usa `hasPermission`/`canAccess` com permissão — todos usam só `isAdmin`, `isManager` ou `hasAnyRole` (`GlobalSearch.tsx:72`, `AppSidebar.tsx:22`, `MobileDrawer.tsx:44`, `MobileBottomNav.tsx:96`, ...). `ProtectedRoute` **aceita** `requiredPermission`/`requiredPermissions`/`minLevel` (`ProtectedRoute.tsx:71-72,120-121`), mas nenhuma rota de `App.tsx` declara — todas passam só `role=`.
  - **Banco**: `select count(*) from pg_policies where coalesce(qual,'')||coalesce(with_check,'') ~* 'permission'` = **0**; a única função que toca `role_permissions` é `rbac_set_role_permissions` (a própria escritora). Nenhuma policy consulta permissão fina; as policies de RBAC usam `EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin')`.
  - **Consequência**: o administrador desliga uma permissão na tela e **nada muda** no acesso. Não é falha de segurança (quem manda é o papel, e o papel está no banco), é funcionalidade decorativa.
  - **Decisão (2026-12-13)**: papéis continuam sendo a fonte de acesso. Ligar a granularidade é mudança de arquitetura e fica com o dono, porque `canAccess` combina as condições com **OR** (`useRBAC.ts:246-266`) — passar `requiredPermission` ao lado de `requiredRole` **não restringe nada**, e exigir só a permissão pode trancar telas de Gestor/Colaborador se o mapa rota→permissão estiver errado.
- **As "4 UIs concorrentes de permissões de role" são 2 telas, com a mesma regra de escrita** — `/admin/permissions` (`pages/PermissionsAdmin.tsx` → `RolePermissionsManager` com edição em lote + `PermissionsManager` com switch otimista) e `/admin` aba RBAC (`components/rbac/RBACDashboard.tsx`, montado em `AdminPanel.tsx:270`, → `RolesTab`, `PermissionsTab`, `PermissionMatrixTab`, `UserRolesTab`). Todas chamam `rbacService.setRolePermissions` → RPC atômica `rbac_set_role_permissions`; `UserRolesTab` usa `rbacService.setUserRoles` → `rbac_set_user_roles`. Não há caminho que grave direto em `role_permissions`/`user_roles` no front. Sobra apenas `components/rbac/AccessControl.tsx` (6 guards declarativos: `AccessControl`, `RequireRole`, `RequirePermission`, `RequireAdmin`, `RequireManager`, `RequireLevel`) sem nenhum consumidor — órfão real, mantido como biblioteca não adotada.
- ~~**Cores HSL/hex sem round-trip em `OrganizationSettings.tsx`**~~ — **Revalidado em 2026-12-13**: o formulário grava HSL (`OrganizationSettings.tsx:95-97`, `hexToHslString(primary|secondary|accent)`) e `ThemeInjector.tsx:11` converte hex legado na injeção da variável CSS (`value.startsWith("#") ? hexToHslString(value) : value`); o round-trip tem teste (`src/test/colorContrastRoundTrip.test.ts`, importando `hexToHslString`/`toHexColor` de `utils/colorContrast`).
- **Metas fixas do BI continuam sem configuração** — `pages/BIDashboard.tsx:123-126` usa `meta: 70` (Adoção), `95` (Pontualidade), `95` (Treinamento), `50` (Nível 5+) e `:206` usa `target={50}` no `KPICard`; não existe tabela de configuração lida pelo app (`grep` por `system_settings`/`app_settings`/`platform_settings` em `src/` = 0). Tornar configurável exige DDL (regra 8), por isso segue pendente.

---

## Contagem final

**Arquivos lidos integralmente: 51** (security 16, auth 7, effects 8, mobile 15, accessibility 5).
**Arquivos de `ui/` inventariados em altitude: 67.**

| Classificação | security | auth | effects | mobile | a11y | ui (custom) | Total |
|---|---|---|---|---|---|---|---|
| ✅ IMPLEMENTADO_TOTAL | 5 | 3 | 8 | **6** | 2 | 5 | **29** |
| 🟨 IMPLEMENTADO_PARCIAL | 9 | 3 | 0 | 1 | 1 | 9 | **23** |
| 🟦 SUGERIDO_OU_INICIADO | 0 | 0 | 0 | **0** | 0 | 1 | **1** |
| ⬛ MORTO_OU_ABANDONADO | 2 | 1 | 0 | **8** | 2 | 3 | **16** |

*(Recontado em 2026-12-13: `MobileBottomNav`, `AccessibilitySettings`, `GestureHandler` e o barrel `mobile/index.ts` subiram a ✅; 29+23+1+16 = 69 = 16+7+8+15+5+18.)*

(Coluna `ui (custom)` cobre os 18 componentes não-shadcn; os 12 órfãos shadcn estão listados na seção de órfãos e não entram nesta tabela.)

---


## Medição de produção — 2026-12-12

Contagens reais lidas do banco de produção (`eidsaqymojyuhprobfpn`), usadas para corrigir as afirmações de "tabela vazia" desta varredura. Onde o texto acima diz "populado" ou "0", o número abaixo é a fonte.

| Tabela | Linhas | Observação |
|---|---|---|
| `profiles` | **8** | não 6 |
| `departments` | 4 | ok |
| `achievements` | 63 | ok |
| `user_achievements` | 14 | ok |
| `login_attempts` | **1.312** | não 1; linhas recentes são sondagem automatizada (`nao.existe.*@taskgifts.internal`) |
| `rate_limit_rules` | **10** | não 0 — seed de `20251231115905…sql:120` (Login 5/min, API Geral 60/min, Password Reset 3/min, 2FA Verify 5/min, Edge Functions 30/min) + 5 regras por função de `20261260000000…sql` (ai-coach, trail-recommendations, competency-alerts, churn-prediction, generate-quiz-questions) |
| `shop_purchases` | **1** | não 0 (compra de 2026-11-20) |
| `trail_enrollments` | **2** | não 0 |
| `user_devices` | 1 | ok |
| `new_device_alerts` | 1 | ok |
| `audit_logs` | 4 | ok |
| `engagement_question_assignments` | 24 | ok |
| `ip_access_logs` | 5 | escrito só por `log_ip_access` (agora `service_role`) |
| `goals` | 3 | ok |
| `learning_trails` | 3 | ok |
| `session_logs` | **0** | caminho de escrita funciona (insert como `service_role` aceito; **prova 2026-12-13**: edge chamada com sessao real gravou a linha, 0 -> 1); falta login real pelo app |
| `rate_limit_logs` | **1** | produtor `rate_limit_registrar` ligado em 5 edge functions via `_shared/rate-limiter.ts` (`ai-coach`, `trail-recommendations`, `competency-alerts`, `churn-prediction`, `generate-quiz-questions`). A linha existente e um bloqueio real: `/functions/ai-coach`, `was_blocked=true`, `request_count=10`, `curl/8.5.0`, 2026-12-12 21:38 UTC ? **o caminho foi exercitado ao vivo**, nao e mais hipotese. Grava so bloqueio por desenho; nenhum limite de usuario real estourou depois disso |
| `security_alerts` | **1** | **Medido em 2026-12-13**: a linha existente é um alerta de teste `lucky_wheel_duplicate_spins` inserido para validar o caminho e já resolvido (0 pendentes) — ver `docs/pendencias/13-caminho-de-security-alerts.md`. **tem produtor** (`raise_lucky_wheel_window_alerts` e `check_boss_win_rate_alerts` por cron, `snapshot_lucky_wheel_payout` diário e os monitores `burn-rate-monitor`/`error-budget-monitor`); nenhuma condição disparou até hoje — `snapshot_lucky_wheel_payout('2026-08-06')` executado em 2026-12-12 devolveu `alerts_raised: 0` com 1 giro no dia (gates: ≥50 giros, duplicata>0, prêmio não configurado>0) |
| `blocked_ips` | 0 | **tem produtor desde 2026-12-12**: `verify-ip/index.ts` consulta `is_ip_blocked` antes da allowlist (bloqueio vence whitelist) e o cron de 15 min `varredura-brute-force` (`public.varrer_brute_force_e_bloquear`, migration `20261261000000`) bloqueia IPs com ≥10 falhas de login na janela. Verificado ao vivo: 10 falhas → linha em `blocked_ips` + `security_alerts.ip_blocked`, segunda execução não duplica. A frase antiga "sem produtor" estava desatualizada |
| `user_two_factor`, `webauthn_credentials`, `webauthn_challenges` | 0 | MFA sem adoção |
| `user_certifications`, `attendance_records`, `checkins`, `action_plans`, `opinions` | 0 | RH sem uso |
| `campaign_teams`, `engagement_answers`, `wager_entries` | 0 | gamificação social sem uso |
| `ip_whitelist` | 0 | `verify-ip` responde `allowed:true, reason:whitelist_empty` |
| `api_request_logs` | **0** | **ganhou produtor em 2026-12-13** (PR #845): `_shared/apiMetrics.ts` expõe `fetchComMetrica(url, init)` — mesmo contrato de `fetch`, mede duração e grava `endpoint`/`method`/`response_status`/`duration_ms` via REST com service role, em `EdgeRuntime.waitUntil`. Instrumentadas as 6 edges que chamam API externa: `ai-coach` (2 chamadas), `generate-quiz-questions`, `detect-new-device` (Resend), `churn-prediction`, `reward-approval-review`, `ai-course-builder`. Falha de rede grava `response_status = 0`. Antes disso o card "API externa" do Error Budget lia a tabela e mostrava "Sem dados" para sempre |
---

## Revalidação linha a linha — 2026-12-14 (fila de auditoria, item 3)

Seções "Gamificação", "RH e Gestão" e "UI, Segurança, Auth e Mobile" foram reconferidas contra o código no
commit da `main` de 2026-12-14, linha a linha, porque eram as últimas sem revisão após a rodada de 2026-12-11.

### Gamificação — o que continua valendo

- **`quiz/QuestionFormDialog.tsx`** — a linha `<SelectItem value="">` descrita na tabela **não existe mais**
  (`QuestionFormDialog.tsx:165-169` usa a sentinela `ALL_DEPARTMENTS`, convertida para `''` no `onValueChange`,
  o padrão do Radix 2.2.5). O "BUG" da coluna "O que falta" está corrigido; a classificação "⚠" da tabela
  continua correta por outro motivo (volume de uso), não por crash.
- **`quiz/MillionaireHelpers.tsx:12`** — `PRIZE_LADDER` segue hardcoded (`[100 … 1.000.000]`). O filtro
  `quizTypes` de `quizService.getDailyRanking` protege o ranking diário; a escada continua sem tabela de
  configuração. Sem mudança de status.
- **`achievements/AchievementGrid`** — `borderGlow` é campo de tipo (`:21`) e valor real das configurações
  (`:30`, `:39`); `:135` não gera mais cor CSS inválida. Corrigido, como registrado.
- **`board/BoardTileRow.tsx:29`** e `auction/AuctionAdminForm` usam a sentinela `__none__` / documentada —
  confirmado que nenhum `<SelectItem value="">` sobrou no núcleo de gamificação:
  `grep -rn 'SelectItem value=""' src/` → **0 ocorrencias em codigo** (a unica e o comentario de
  regressao em `src/test/questionFormDialogDepartamento.test.tsx:6`, que documenta o bug).
- **Componentes de gamificação em `ui/` sem consumidor** — `ui/daily-challenges.tsx` (343 l),
  `ui/power-ups.tsx` (321 l) e `ui/team-challenges.tsx` (288 l) continuam sem importador. O que existe no
  dashboard é `components/TeamChallenges.tsx` + `data-tour="daily-challenges"` (atributo de tour, não o
  componente). Não é trabalho perdido: são telas alternativas da mesma funcionalidade, já ligadas por
  `TeamChallenges.tsx`; ficam como biblioteca não adotada.

### Veredito

Nenhum trabalho parcial novo na seção. As três pendências reais de gamificação são de **dado** (volume zero
em leilões/palpite/torneio/etc., já listadas em "Features dormentes"), não de código.

### RH e Gestão — o que continua valendo

Reconferido contra o código, item por item dos "Achados graves" e das "Menções honrosas":

- **Achado #1 (clima inalcançável, `MIN_RESPONDENTS = 5`)** — confirmado: `services/engagementDiagnosticsService.ts:12`
  continua com 5 e o banco aplica a mesma regra. É limitação de **tamanho do tenant** (6 perfis, 4 departamentos),
  não defeito; fica registrado como decisão de produto em aberto, não como trabalho perdido de agente.
- **Achado #2 (funil de engajamento)** — o diagnóstico de 2026-12-12 (RPC executada com `ROLLBACK` em produção,
  retornou uuid) encerra a dúvida: é **adoção**, não defeito. As 24 atribuições seguem `answered_at IS NULL`.
- **Achado #3 (`SuccessionPanel` com classes Tailwind dinâmicas)** — **resolvido de fato**: `SuccessionPanel.tsx:74-77`
  traz `cardClass`/`iconBgClass`/`iconClass` como literais completos (nenhuma interpolação `from-${...}` restou no arquivo).
- **Achado #4 (`TeamCompetencyDashboard` com top-20 global e chave pública)** — resolvido: `invokeEdgeSafe` +
  `useAllTeamMembers()` cruzado com `useProfiles()` (`:43-51`), com teste `src/test/equipeRealGestor.test.ts`.
- **Menção honrosa "Ver Detalhes sem `onClick`"** — resolvida: `ManagerComponents.tsx:74` passou a ter
  `onClick={() => setDetalhesAbertos(true)}` + `aria-label`, e o diálogo `:77-122` lista XP, streak, quests,
  última atividade e departamento de cada membro em risco.
- **Menção honrosa `TeamMemberRow` divide por `questsTotal` sem guarda** — resolvida: `:50` usa
  `Math.max(member.questsTotal, 1)` e `:68` mostra "sem quests atribuídas" quando não há atribuição.
- **Menção honrosa `DashboardHeader` `streak={7}`** — resolvida: `DashboardHeader.tsx:220` usa
  `perfilAtual?.streak ?? 0`.
- **Menção honrosa `DashboardFooter` com telemetria fabricada** — resolvida: `DashboardFooter.tsx:44-47` mostra
  conexão real (`navigator.onLine` + listeners `online`/`offline`), `:62` a versão real do build
  (`VITE_APP_VERSION`) e `:63-70` o relógio local. Não há mais "Security: Max", "Latency: 12ms" nem "Engine v4.2.0".
- **`GoalCard` com paleta dark-only** — resolvida: só tokens do tema; guarda em `src/test/temaClaroGoalCard.test.ts`.
- **`EngagementCharts.tsx` com `Math.random()`** — **resolvido**: `Math.random` saiu; o skeleton usa
  `ALTURAS_DO_SKELETON` fixo (`EngagementCharts.tsx:79-80`), justamente para a tela não piscar. O que restou no
  arquivo é o comentário que documenta o bug antigo.

### UI, Segurança, Auth e Mobile — o que continua valendo

- **Barrel `components/security/index.ts`** — confirmado órfão: `grep -rn 'from "@/components/security"' src/` → **0**.
  É um arquivo de reexportação sem importador; os 11 componentes têm import direto. Inofensivo (o bundler
  elimina por tree-shaking), fica registrado como candidato a remoção — não é funcionalidade perdida.
- **`FocusTrap` montado** — confirmado nos três overlays base: `ui/dialog.tsx:7,95`, `ui/sheet.tsx:8,83`,
  `ui/alert-dialog.tsx:7,66`; regressão em `src/test/focusTrapNosOverlays.test.tsx`.
- **`GestureHandler` montado** — confirmado: consumido por `components/TrailDependencyTree.tsx:14,398`
  (`onPinch`/`onPinchEnd` ligados a `handlePinch`/`handlePinchEnd`), com regressão
  `src/test/gestureHandlerPinch.test.tsx`. **Não é mais órfão**; o item de backlog anterior está encerrado.
- **Achado #3 (IP whitelist / geo-blocking)** — fechado nas rodadas de 2026-12-12/13 (PRs #789 e #791);
  `verify-ip` aplica geo-block e o admin edita as regras. O serviço `ipWhitelistService.checkIpWhitelisted`
  segue sem chamador **por redundância** com a edge `verify-ip`, não por falta de enforcement.
- **Achado #4 (dashboard de segurança com "protegido" por tabela vazia)** — fechado: exige 2FA + passkey
  reais, e "Indisponível" aparece quando a RPC falha (`securityOverviewTelemetria.test.tsx`).

### Veredito das três seções

Nenhum trabalho parcial novo. O que sobra é: (a) **dado** — tabelas vazias por adoção; (b) **decisão de
produto** — `MIN_RESPONDENTS = 5` num tenant de 6 pessoas e `PRIZE_LADDER` sem tabela de configuração;
(c) **limpeza opcional** — o barrel `components/security/index.ts`. Com isso, a fila item 3 ("Gamificação",
"RH e Gestão", "UI, Segurança, Auth e Mobile") fica **encerrada**.

## IP whitelist e geobloqueio — estado real em 2026-12-14

Fechado o achado #3 (whitelist "órfã"). A cadeia está viva; o que faltava era o limite dela:

- **Escrita e leitura**: `src/services/ipWhitelistService.ts:107` chama a RPC `is_ip_whitelisted`;
  `src/hooks/useIpWhitelist.ts` alimenta `src/components/admin/IpWhitelistManager.tsx`, montado em
  `src/pages/AdminPanel.tsx:73,269` (aba `ip-whitelist`). Não é tela decorativa.
- **Gate de acesso**: `src/components/IpAccessGuard.tsx` é montado em `src/components/Providers.tsx:119,140`
  e usa `src/lib/ipAccess.ts:34-37`. `Auth.tsx:49` reaproveita o mesmo cache de módulo.
- **Banco hoje**: `ip_whitelist` 0 linhas (recurso desligado ⇒ libera geral), `geo_blocking_rules` 0 linhas,
  `ip_access_logs` 5 linhas de 2026-11-21/22, todas `was_allowed=false` com `reason=whitelist_check_error`.
- **Limite que o dono precisa saber**: `POST /functions/v1/verify-ip` responde **401
  `UNAUTHORIZED_NO_AUTH_HEADER`** sem JWT (verificado com `curl` em 2026-12-14). Logo a restrição por IP
  protege **usuário logado**, não visitante anônimo — para anônimo o `ipAccess.ts` cai em fail-open. O
  `whitelist_check_error` histórico é do bug antigo de `head:true` + `data.length`, já corrigido por `count`
  (`supabase/functions/verify-ip/index.ts:126-131`).

## Varredura total de órfãos por referência literal — 2026-12-15

Método: **932** arquivos em `src/components`, `src/hooks`, `src/services` e `src/lib` cruzados contra
referência literal ao próprio nome (import `"@/…/nome"`) em qualquer arquivo do repo fora de
`src/test`. Medida na main `46dfecc8`. Diferente da seção "Órfãos em `ui/`", que conta importadores
(exatos), esta varredura é por string e por isso tem falso negativo em nome genérico (`sidebar` casa com
textos como `"sidebar"`); para `ui/` vale a contagem anterior.

Resultado: **17 órfãos (2.387 linhas)**, todos triados. Nenhum é feature pérdida que precise ser ligada.

| Órfão | Linhas | Veredito |
| --- | --- | --- |
| `ui/aspect-ratio`, `ui/carousel`, `ui/context-menu`, `ui/hover-card`, `ui/menubar`, `ui/navigation-menu`, `ui/sidebar` | 1.404 | **apagados em 2026-12-15** (chore: remove orfaos shadcn). Prova: zero import de `@/components/ui/<x>` em `src/`; nomes de export (`SidebarProvider`, `Menubar`…) só aparecem em `stories/layout/Containers.stories.tsx:233`, que usa classes CSS (`aspect-square`), não o componente. `ui/sidebar` tambem nao era usado: o app tem sidebar propria em `components/sidebar/` e `AppSidebar.tsx`, e os tokens CSS `--sidebar-*` que ele exigia nunca existiram em `src/index.css` (so a definicao morta em `tailwind.config.ts`, tambem removida). Junto sairam as 6 dependencias dedicadas (`@radix-ui/react-{aspect-ratio,context-menu,hover-card,menubar,navigation-menu}` e `embla-carousel-react`, zero uso fora desses arquivos) e o teto de lint caiu de 1823 para 1807 warnings |
| `ui/toast.tsx` + `ui/toaster.tsx` | 109 | substituídos por `sonner` em todo o app; a guarda `src/test/avisoUnico.test.tsx:52` proíbe `Providers` de importar `ui/toaster` (impede aviso duplicado). Manter os arquivos é a única razão de a guarda existir |
| `ui/micro-quest-card.tsx` (269) e `ui/weekly-goals-tracker.tsx` (292) | 561 | telas alternativas de desafio. A fonte real — `user_challenges` (30 linhas) lida por `autoChallengesService.ts:188` — **já tem UI montada**: `AutoChallengesWidget` em `components/dashboard/DashboardLeftColumn.tsx:53`. Ligar duplicaria a mesma lista com outro visual |
| `lib/pushOutbox` (217), `bossAutoHooks` (220), `warAutoHooks` (262), `campaignTeamSplitRevert` (136), `auctionEngine` (103), `bossAlerts` (124), `cardPackNotifications` (84) | 1.146 | motores **puros** que espelham RPC/trigger do banco; cada um tem teste `*.simulation.test.ts` e o cabeçalho declara que não escrevem nada. São contrato executável (SQL ↔ TS), não feature parada |
| `lib/copy.ts` | 17 | vocabulário único (`TERMS`). O PLANO-200 manda **cortar** (`docs/planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md:2988`), mas existe guarda `src/test/vocabularioUnico.test.ts` que valida `docs/agentes/regras-dominio.md` contra `TERMS`. Decisão de produto pendente; **não apagar** |

Frentes mecânicas conferidas na mesma rodada, com resultado limpo:

- **Páginas fora de rota: zero.** 91 páginas entram por `lazyComCarregador("Nome")` em `src/App.tsx` e
  `Auth.tsx` é importada direta; nenhum arquivo de `src/pages/` ficou sem rota.
- **Botão morto: zero** — `grep 'onClick={() => {}}'`, `onClick={undefined}` e `disabled={true}` em `src/`
  (fora de teste): 0 ocorrência.
- **`console.log` em produção: zero.** Restam apenas `import.meta.env.DEV` em
  `src/hooks/usePerformanceTrack.ts:16,24,34` (hook montado por `PageWrapper.tsx:21`) e stories.
- **RPC de negócio sem tela: zero.** Das **236** funções de `public` com ACL para `authenticated`, 21 não
  são chamadas por `src/` nem por edge function — e todas as 21 são helper de trigger/RLS/cron
  (`set_*_updated_at`, `badge_hook_*`, `sync_board_blocked_at`, `trim_push_sync_events`,
  `check_stale_cron_jobs`, `validate_auction_window`, `rls_auto_enable`…), chamadas dentro do próprio banco.
  Nenhuma RPC de produto ficou pronta e sem UI.
- **`TODO`/`FIXME`/`WIP`: zero** no código de produção (as 4 ocorrências da busca são a palavra "TODOS" em
  comentário).
