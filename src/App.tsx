import { TopLoadingBar } from "@/components/navigation/TopLoadingBar";
import { SinalDeCarregamentoDaRota, useAvisarSuspensao } from "@/components/navigation/SinalDeCarregamento";
import { Routes, Route, useLocation, useNavigate, Navigate, createBrowserRouter, RouterProvider } from "react-router-dom";
import * as Sentry from "@sentry/react";

// Etapa 186: sem o wrapper o Sentry nao sabe qual rota foi montada e cai na URL
// crua. Com ele a transacao sai como "/trails/:id".
const RotasBase = Sentry.wrapReactRouterRouting(Routes);
import { motion } from "framer-motion";
import { PageTransition } from "@/components/navigation/PageTransition";
import { OnboardingTourProvider } from "@/contexts/OnboardingTourContext";
import { NavigationGuardProvider } from "@/contexts/NavigationGuardContext";
import { BreadcrumbLabelProvider } from "@/contexts/BreadcrumbLabelContext";
import { KeyboardShortcutsHelp } from "@/components/KeyboardShortcutsHelp";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { BadgeDeNotificacoes } from "@/components/BadgeDeNotificacoes";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";
import { AtualizacaoDoApp } from "@/components/AtualizacaoDoApp";
import { MobileBottomNav, NetworkStatusBar } from "@/components/mobile";
import { ScrollToTopFABDaRota, AppShellSkeleton, IndicadorAtrasado } from "@/components/navigation";
import { SkipLinks, useAccessibilityOpcoes } from "@/components/accessibility";
import { TourSpotlight, TourLauncher, ToursPadraoRegistrar } from "@/components/onboarding";
import { CommandPalette } from "@/components/CommandPalette";
import { FloatingCommandHint } from "@/components/ui/command-trigger";
import { useIsMobile } from "@/hooks/use-mobile";
import { navegacaoPorClique } from "@/lib/anuncioDeRota";
import { Suspense, useEffect, type ReactNode } from "react";
import { lazyWithRetry, monitorarPreloadQuebrado } from "@/lib/lazyWithRetry";
import { prefetchEmOciosidade } from "@/lib/routeChunks";

import { Shield } from "lucide-react";
import { useScrollRestoration, useTelemetriaDeVoltarDoNavegador } from "@/hooks/useNavigationHelpers";
import { informarRotaAtualDeVitals } from "@/lib/webVitals";
import { iniciarColetaDeEventos } from "@/lib/coletaDeEventos";
import { useRouteTelemetry } from "@/hooks/useRouteTelemetry";
 import { useSwipeNavigation } from "@/hooks/useSwipeNavigation";
import { Providers } from "@/components/Providers";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";
import { type AppRole } from "@/hooks/useRBAC";
import { useAuth } from "@/hooks/useAuth";
import { useRouteTitle } from "@/hooks/useRouteTitle";
import { GlobalErrorBoundary } from "@/components/GlobalErrorBoundary";

// Eagerly loaded routes (critical path)
import Auth from "./pages/Auth";
import { aguardandoSegundoFator } from "@/lib/pendingTwoFactor";
import { destinoPosLogin, deveRedirecionarDaRedefinicao } from "@/lib/redirecionamentoSeguro";

// Lazy loaded routes (code splitting)
/** Page de /pages com o mesmo loader do prefetch (src/lib/routeChunks.ts). */
const lazyComCarregador = (pagina: string) =>
  lazyWithRetry(() => import(`./pages/${pagina}.tsx` as string));
const Index = lazyComCarregador("Index");
const Profile = lazyComCarregador("Profile");
const CertificateVerify = lazyComCarregador("CertificateVerify");
const ManagerDashboard = lazyComCarregador("ManagerDashboard");
const QuestBuilder = lazyComCarregador("QuestBuilder");
const EngagementReports = lazyComCarregador("EngagementReports");
const AuditLogs = lazyComCarregador("AuditLogs");
const RegistrosExcluidos = lazyComCarregador("RegistrosExcluidos");
const LiberacoesDeBanco = lazyComCarregador("LiberacoesDeBanco");
const DemographicAttributesAdmin = lazyComCarregador("DemographicAttributesAdmin");
const RealTimeAnalytics = lazyComCarregador("RealTimeAnalytics");
const LearningTrails = lazyComCarregador("LearningTrails");
const TrailDetail = lazyComCarregador("TrailDetail");
const Attendance = lazyComCarregador("Attendance");
const ExecutiveDashboard = lazyComCarregador("ExecutiveDashboard");
const Shop = lazyComCarregador("Shop");
const ShopAdmin = lazyComCarregador("ShopAdmin");
const SocialFeed = lazyComCarregador("SocialFeed");
const Achievements = lazyComCarregador("Achievements");
const Notifications = lazyComCarregador("Notifications");
const NotFound = lazyComCarregador("NotFound");
const PersonalStats = lazyComCarregador("PersonalStats");
const SeasonalEventDetail = lazyComCarregador("SeasonalEventDetail");
const Duels = lazyComCarregador("Duels");
const LuckyWheelPage = lazyComCarregador("LuckyWheelPage");
const PredictionMarketsPage = lazyComCarregador("PredictionMarketsPage");
const PredictionAdminPage = lazyComCarregador("PredictionAdminPage");
const LuckyWheelAdmin = lazyComCarregador("LuckyWheelAdmin");
const MissoesDepartamentoAdmin = lazyComCarregador("MissoesDepartamentoAdmin");
const CompetenciasAdmin = lazyComCarregador("CompetenciasAdmin");
const ScratchCardPage = lazyComCarregador("ScratchCardPage");
const CardAlbumPage = lazyComCarregador("CardAlbumPage");
const AuctionsPage = lazyComCarregador("AuctionsPage");
const AuctionsAdmin = lazyComCarregador("AuctionsAdmin");
const LightningQuizPage = lazyComCarregador("LightningQuizPage");
const BingoPage = lazyComCarregador("BingoPage");
const MemoryGamePage = lazyComCarregador("MemoryGamePage");
const SequenceGamePage = lazyComCarregador("SequenceGamePage");
const BoardTrailPage = lazyComCarregador("BoardTrailPage");
const DailyWagerPage = lazyComCarregador("DailyWagerPage");
const MemoryDeckAdminPage = lazyComCarregador("MemoryDeckAdminPage");
const BoardTrailAdminPage = lazyComCarregador("BoardTrailAdminPage");
const WagerQuestionAdminPage = lazyComCarregador("WagerQuestionAdminPage");
const SequenceProcedureAdminPage = lazyComCarregador("SequenceProcedureAdminPage");
const TournamentsPage = lazyComCarregador("TournamentsPage");
const DepartmentWarPage = lazyComCarregador("DepartmentWarPage");
const BossBattlePage = lazyComCarregador("BossBattlePage");
const DailyQuiz = lazyComCarregador("DailyQuiz");
const QuizAdmin = lazyComCarregador("QuizAdmin");
const AdminPanel = lazyComCarregador("AdminPanel");
const BIDashboard = lazyComCarregador("BIDashboard");
const Goals = lazyComCarregador("Goals");
const MinhasMissoes = lazyComCarregador("MinhasMissoes");
const MinhasTarefas = lazyComCarregador("MinhasTarefas");
const PesosDeTarefa = lazyComCarregador("PesosDeTarefa");
const ContinuousEngagement = lazyComCarregador("ContinuousEngagement");
const ClimateDiagnostics = lazyComCarregador("ClimateDiagnostics");
const OpinionChannel = lazyComCarregador("OpinionChannel");
const ActionPlans = lazyComCarregador("ActionPlans");
const Nr1Risks = lazyComCarregador("Nr1Risks");
const Checkins = lazyComCarregador("Checkins");
const Pdi = lazyComCarregador("Pdi");
const Leagues = lazyComCarregador("Leagues");
const Mentoria = lazyComCarregador("Mentoria");
const Surveys = lazyComCarregador("Surveys");
const ClimateSurveys = lazyComCarregador("ClimateSurveys");
const ClimateSurveyAdmin = lazyComCarregador("ClimateSurveyAdmin");
const Feedback = lazyComCarregador("Feedback");
const Announcements = lazyComCarregador("Announcements");
const ForgotPassword = lazyComCarregador("ForgotPassword");
const ResetPassword = lazyComCarregador("ResetPassword");
const SecurityDashboard = lazyComCarregador("SecurityDashboard");
const PermissionsAdmin = lazyComCarregador("PermissionsAdmin");
const ApiKeysAdmin = lazyComCarregador("ApiKeysAdmin");
const ChavesIndicadores360 = lazyComCarregador("ChavesIndicadores360");
const AdminTelemetria = lazyComCarregador("AdminTelemetria");
const AdminSaudeNavegacao = lazyComCarregador("AdminSaudeNavegacao");
const WebhooksAdmin = lazyComCarregador("WebhooksAdmin");
const WebhookSubscriptionDetail = lazyComCarregador("WebhookSubscriptionDetail");
const WebhookSubscriptionNew = lazyComCarregador("WebhookSubscriptionNew");
const WebhooksExecutive = lazyComCarregador("WebhooksExecutive");
const SecurityRunbook = lazyComCarregador("SecurityRunbook");
const SecurityDigests = lazyComCarregador("SecurityDigests");
const ReliabilitySLO = lazyComCarregador("ReliabilitySLO");
const ErrorBudget = lazyComCarregador("ErrorBudget");
const BurnRate = lazyComCarregador("BurnRate");
const Runbook = lazyComCarregador("Runbook");
const IncidentMetrics = lazyComCarregador("IncidentMetrics");
const Postmortems = lazyComCarregador("Postmortems");
const ExecutiveMonthlyReport = lazyComCarregador("ExecutiveMonthlyReport");
const SalesCampaigns = lazyComCarregador("SalesCampaigns");
const SalesCampaignDetail = lazyComCarregador("SalesCampaignDetail");
const CampaignTeamRanking = lazyComCarregador("CampaignTeamRanking");
const CampaignTeamsDashboard = lazyComCarregador("CampaignTeamsDashboard");
const CampaignHistory = lazyComCarregador("CampaignHistory");

/**
 * Fallback do Suspense de rota: avisa a TopLoadingBar e cobre o miolo.
 * Nada aparece nos primeiros 150 ms (rota em cache abre sem piscar); o
 * esqueleto, quando aparece, usa a barra de carregamento com duracao minima
 * de 400 ms (etapa 70).
 */
function FallbackDaRota() {
  useAvisarSuspensao();
  return (
    <IndicadorAtrasado>
      <AppShellSkeleton />
    </IndicadorAtrasado>
  );
}

/**
 * Um Suspense por rota. O `PageTransition` tem key do pathname, entao o quadro
 * de carregamento so cobre o miolo: a cromia (barra inferior, offline, paleta)
 * e a propria TopLoadingBar continuam montadas (etapa 60).
 */
function RotaCarregavel({ children }: { children: ReactNode }) {
  return (
    <SinalDeCarregamentoDaRota>
      <Suspense fallback={<FallbackDaRota />}>{children}</Suspense>
    </SinalDeCarregamentoDaRota>
  );
}

// Os atalhos de pulo precisam saber o tamanho da tela (o alvo da navegacao
// muda entre a sidebar do desktop e a barra inferior do celular).
function AtalhosDePulo() {
  const isMobile = useIsMobile();
  return (
    <SkipLinks
      links={[
        { id: "skip-main", label: "Ir para conteúdo principal", target: "#main-content" },
        {
          id: "skip-nav",
          label: "Ir para navegação",
          target: isMobile ? "#mobile-nav" : "#main-nav",
        },
      ]}
    />
  );
}

// Global mobile components wrapper
function MobileGlobalComponents() {
  const isMobile = useIsMobile();
  const location = useLocation();
  
  const hideBottomNav = location.pathname === "/auth" || 
                        location.pathname === "/forgot-password" || 
                        location.pathname === "/reset-password";
  
  // A barra de rede e o convite de instalação não são exclusivos do celular:
  // o app é instalável no desktop (manifest com display standalone) e quem
  // trabalha no navegador também perde conexão.
  return (
    <>
      {isMobile && !hideBottomNav && <MobileBottomNav />}
      {isMobile && <ScrollToTopFABDaRota />}
      <NetworkStatusBar />
      <PWAInstallPrompt />
      <AtualizacaoDoApp />
    </>
  );
}

// Scroll restoration wrapper
function ScrollRestorationProvider({ children }: { children: React.ReactNode }) {
  useScrollRestoration();
   useSwipeNavigation();
  // Etapa 183: Voltar do proprio navegador (popstate) tambem vira nav_back.
  useTelemetriaDeVoltarDoNavegador();
  // Etapa 185: a metrica de Web Vital sai marcada com a rota em que ocorreu.
  const { pathname } = useLocation();
  useEffect(() => {
    informarRotaAtualDeVitals(pathname);
  }, [pathname]);
  // Troca de rota por clique em botao (nao link) tambem anuncia e leva o foco.
  useEffect(() => {
    window.addEventListener("click", navegacaoPorClique);
    return () => window.removeEventListener("click", navegacaoPorClique);
  }, []);
  return <>{children}</>;
}

// Etapa A72: o trio ProtectedRoute + PageTransition + RotaCarregavel se repetia
// em 82 rotas. O papel continua vindo de ProtectedRoute; a troca da tela usa a
// key do pathname no RotasBase, por isso o PageTransition não pode ter key própria.
const RotaProtegida = ({ role, children }: { role?: AppRole; children: React.ReactNode }) => (
  <ProtectedRoute requiredRole={role}>
    <PageTransition>
      <RotaCarregavel>{children}</RotaCarregavel>
    </PageTransition>
  </ProtectedRoute>
);

const RotasDoApp = () => {
  const { user } = useAuth();
  const location = useLocation();

  // Etapa 193: um page_view por navegacao, com a rota em forma de padrao.
  // Sem sessao o hook nao enfileira (anonimo fica fora de ux_events).
  useRouteTelemetry({ papel: user ? "user" : null, release: import.meta.env.VITE_APP_VERSION ?? null });

  // Sem AnimatePresence/mode="wait": com ele a tela nova só montava depois da
  // saída (250 ms) e ainda animava a entrada. A rota nova monta na hora e
  // anima só a entrada, em <=150 ms (etapa 53).
  return (
    <RotasBase location={location} key={location.pathname}>
        <Route path="/" element={<RotaProtegida><Index /></RotaProtegida>} />
        {/* Durante a verificação do segundo fator a sessão já existe, mas o
            login ainda não está concluído: navegar para "/" aqui deixaria o
            usuário entrar sem o código e desmontaria a tela que o pede. */}
        <Route path="/auth" element={user && !aguardandoSegundoFator() ? <Navigate to={destinoPosLogin(location.search)} replace /> : <PageTransition><RotaCarregavel><Auth /></RotaCarregavel></PageTransition>} />
        <Route path="/forgot-password" element={user ? <Navigate to="/" replace /> : <PageTransition><RotaCarregavel><ForgotPassword /></RotaCarregavel></PageTransition>} />
        {/* Quem chega com ?token= veio de um link de redefinição aprovado pelo gestor:
        mandar para "/" só porque existe sessão viva em outra aba descartaria o token. */}
        <Route path="/reset-password" element={deveRedirecionarDaRedefinicao(!!user, location.search, location.hash) ? <Navigate to="/" replace /> : <PageTransition><RotaCarregavel><ResetPassword /></RotaCarregavel></PageTransition>} />
        {/* Verificação pública de certificados — acessível sem autenticação. */}
        <Route path="/verificar" element={<PageTransition><RotaCarregavel><CertificateVerify /></RotaCarregavel></PageTransition>} />
        <Route path="/verificar/:code" element={<PageTransition><RotaCarregavel><CertificateVerify /></RotaCarregavel></PageTransition>} />
        <Route path="/security" element={<RotaProtegida role="admin"><SecurityDashboard /></RotaProtegida>} />
        <Route path="/profile" element={<RotaProtegida><Profile /></RotaProtegida>} />
        <Route path="/manager" element={<RotaProtegida role="manager"><ManagerDashboard /></RotaProtegida>} />
        <Route path="/quest-builder" element={<RotaProtegida role="manager"><QuestBuilder /></RotaProtegida>} />
        <Route path="/reports" element={<RotaProtegida role="manager"><EngagementReports /></RotaProtegida>} />
        <Route path="/audit" element={<RotaProtegida role="admin"><AuditLogs /></RotaProtegida>} />
        <Route path="/admin/registros-excluidos" element={<RotaProtegida role="admin"><RegistrosExcluidos /></RotaProtegida>} />
        <Route path="/admin/liberacoes-de-banco" element={<RotaProtegida role="admin"><LiberacoesDeBanco /></RotaProtegida>} />
        <Route path="/analytics" element={<RotaProtegida role="admin"><RealTimeAnalytics /></RotaProtegida>} />
        <Route path="/trails" element={<RotaProtegida><LearningTrails /></RotaProtegida>} />
        <Route path="/trails/:id" element={<RotaProtegida><TrailDetail /></RotaProtegida>} />
        <Route path="/ponto" element={<RotaProtegida><Attendance /></RotaProtegida>} />
        <Route path="/executivo" element={<RotaProtegida role="admin"><ExecutiveDashboard /></RotaProtegida>} />
        <Route path="/feed" element={<RotaProtegida><SocialFeed /></RotaProtegida>} />
        <Route path="/conquistas" element={<RotaProtegida><Achievements /></RotaProtegida>} />
        <Route path="/notificacoes" element={<RotaProtegida><Notifications /></RotaProtegida>} />
        <Route path="/estatisticas" element={<RotaProtegida><PersonalStats /></RotaProtegida>} />
        <Route path="/loja" element={<RotaProtegida><Shop /></RotaProtegida>} />
        <Route path="/eventos/:eventId" element={<RotaProtegida><SeasonalEventDetail /></RotaProtegida>} />
        <Route path="/duelos" element={<RotaProtegida><Duels /></RotaProtegida>} />
        <Route path="/roleta" element={<RotaProtegida><LuckyWheelPage /></RotaProtegida>} />
        <Route path="/roleta/admin" element={<RotaProtegida role="admin"><LuckyWheelAdmin /></RotaProtegida>} />
        <Route path="/missoes/admin" element={<RotaProtegida role="admin"><MissoesDepartamentoAdmin /></RotaProtegida>} />
        <Route path="/leilao" element={<RotaProtegida><AuctionsPage /></RotaProtegida>} />
        <Route path="/leilao/admin" element={<RotaProtegida role="admin"><AuctionsAdmin /></RotaProtegida>} />
        <Route path="/previsoes" element={<RotaProtegida><PredictionMarketsPage /></RotaProtegida>} />
        <Route path="/previsoes/admin" element={<RotaProtegida role="admin"><PredictionAdminPage /></RotaProtegida>} />
        <Route path="/raspadinha" element={<RotaProtegida><ScratchCardPage /></RotaProtegida>} />
        <Route path="/album" element={<RotaProtegida><CardAlbumPage /></RotaProtegida>} />
        <Route path="/relampago" element={<RotaProtegida><LightningQuizPage /></RotaProtegida>} />
        <Route path="/bingo" element={<RotaProtegida><BingoPage /></RotaProtegida>} />
        <Route path="/memoria" element={<RotaProtegida><MemoryGamePage /></RotaProtegida>} />
        <Route path="/sequencia" element={<RotaProtegida><SequenceGamePage /></RotaProtegida>} />
        <Route path="/tabuleiro" element={<RotaProtegida><BoardTrailPage /></RotaProtegida>} />
        <Route path="/pergunta-do-dia" element={<RotaProtegida><DailyWagerPage /></RotaProtegida>} />
        <Route path="/sequencia/admin" element={<RotaProtegida role="admin"><SequenceProcedureAdminPage /></RotaProtegida>} />
        <Route path="/memoria/admin" element={<RotaProtegida role="admin"><MemoryDeckAdminPage /></RotaProtegida>} />
        <Route path="/tabuleiro/admin" element={<RotaProtegida role="admin"><BoardTrailAdminPage /></RotaProtegida>} />
        <Route path="/pergunta-do-dia/admin" element={<RotaProtegida role="admin"><WagerQuestionAdminPage /></RotaProtegida>} />
        <Route path="/torneios" element={<RotaProtegida><TournamentsPage /></RotaProtegida>} />
        <Route path="/guerra-departamentos" element={<RotaProtegida><DepartmentWarPage /></RotaProtegida>} />
        <Route path="/chefao" element={<RotaProtegida><BossBattlePage /></RotaProtegida>} />
        <Route path="/quiz" element={<RotaProtegida><DailyQuiz /></RotaProtegida>} />
        <Route path="/quiz/admin" element={<RotaProtegida role="manager"><QuizAdmin /></RotaProtegida>} />
        <Route path="/admin" element={<RotaProtegida role="admin"><AdminPanel /></RotaProtegida>} />
        <Route path="/bi" element={<RotaProtegida role="manager"><BIDashboard /></RotaProtegida>} />
        <Route path="/goals" element={<RotaProtegida><Goals /></RotaProtegida>} />
        <Route path="/minhas-missoes" element={<RotaProtegida><MinhasMissoes /></RotaProtegida>} />
        <Route path="/minhas-tarefas" element={<RotaProtegida><MinhasTarefas /></RotaProtegida>} />
        <Route path="/admin/pesos-de-tarefa" element={<RotaProtegida role="manager"><PesosDeTarefa /></RotaProtegida>} />
        <Route path="/engajamento" element={<RotaProtegida><ContinuousEngagement /></RotaProtegida>} />
        <Route path="/engajamento/diagnostico" element={<RotaProtegida role="manager"><ClimateDiagnostics /></RotaProtegida>} />
        <Route path="/engajamento/opinioes" element={<RotaProtegida><OpinionChannel /></RotaProtegida>} />
        <Route path="/planos-acao" element={<RotaProtegida role="manager"><ActionPlans /></RotaProtegida>} />
        <Route path="/engajamento/nr1" element={<RotaProtegida role="manager"><Nr1Risks /></RotaProtegida>} />
        <Route path="/checkins" element={<RotaProtegida role="manager"><Checkins /></RotaProtegida>} />
        <Route path="/pdi" element={<RotaProtegida><Pdi /></RotaProtegida>} />
        <Route path="/competencias/admin" element={<RotaProtegida role="admin"><CompetenciasAdmin /></RotaProtegida>} />
        <Route path="/leagues" element={<RotaProtegida><Leagues /></RotaProtegida>} />
        <Route path="/mentoria" element={<RotaProtegida><Mentoria /></RotaProtegida>} />
        <Route path="/surveys" element={<RotaProtegida><Surveys /></RotaProtegida>} />
        <Route path="/clima" element={<RotaProtegida><ClimateSurveys /></RotaProtegida>} />
        <Route path="/clima/admin" element={<RotaProtegida role="manager"><ClimateSurveyAdmin /></RotaProtegida>} />
        <Route path="/feedback" element={<RotaProtegida><Feedback /></RotaProtegida>} />
        <Route path="/announcements" element={<RotaProtegida><Announcements /></RotaProtegida>} />
        {/* Rota legada: as duas telas se chamavam "Central de seguranca". Mantida
            como redirecionamento para nao quebrar links antigos e notificacoes. */}
        <Route path="/security-dashboard" element={<Navigate to="/security" replace />} />
        <Route path="/admin/permissions" element={<RotaProtegida role="admin"><PermissionsAdmin /></RotaProtegida>} />
        <Route path="/admin/api-keys" element={<RotaProtegida role="admin"><ApiKeysAdmin /></RotaProtegida>} />
        <Route path="/admin/chaves-360" element={<RotaProtegida role="admin"><ChavesIndicadores360 /></RotaProtegida>} />
        <Route path="/admin/telemetria" element={<RotaProtegida role="admin"><AdminTelemetria /></RotaProtegida>} />
        <Route path="/admin/webhooks" element={<RotaProtegida role="admin"><WebhooksAdmin /></RotaProtegida>} />
        <Route path="/admin/webhooks/executive" element={<RotaProtegida role="admin"><WebhooksExecutive /></RotaProtegida>} />
        <Route path="/admin/security-runbook" element={<RotaProtegida role="admin"><SecurityRunbook /></RotaProtegida>} />
        <Route path="/admin/security-digests" element={<RotaProtegida role="admin"><SecurityDigests /></RotaProtegida>} />
        <Route path="/admin/reliability" element={<RotaProtegida role="admin"><ReliabilitySLO /></RotaProtegida>} />
        <Route path="/admin/error-budget" element={<RotaProtegida role="admin"><ErrorBudget /></RotaProtegida>} />
        <Route path="/admin/burn-rate" element={<RotaProtegida role="admin"><BurnRate /></RotaProtegida>} />
        <Route path="/admin/runbook/:type" element={<RotaProtegida role="admin"><Runbook /></RotaProtegida>} />
        <Route path="/admin/incident-metrics" element={<RotaProtegida role="admin"><IncidentMetrics /></RotaProtegida>} />
        <Route path="/admin/postmortems" element={<RotaProtegida role="admin"><Postmortems /></RotaProtegida>} />
        <Route path="/admin/atributos-demograficos" element={<RotaProtegida role="manager"><DemographicAttributesAdmin /></RotaProtegida>} />
        <Route path="/admin/executive-report" element={<RotaProtegida role="admin"><ExecutiveMonthlyReport /></RotaProtegida>} />
        <Route path="/admin/webhooks/new" element={<RotaProtegida role="admin"><WebhookSubscriptionNew /></RotaProtegida>} />
        <Route path="/admin/webhooks/:id" element={<RotaProtegida role="admin"><WebhookSubscriptionDetail /></RotaProtegida>} />
        <Route path="/loja/admin" element={<RotaProtegida role="admin"><ShopAdmin /></RotaProtegida>} />
        <Route path="/campanhas" element={<RotaProtegida><SalesCampaigns /></RotaProtegida>} />
        <Route path="/campanhas/historico" element={<RotaProtegida><CampaignHistory /></RotaProtegida>} />
        <Route path="/campanhas/equipes" element={<RotaProtegida><CampaignTeamsDashboard /></RotaProtegida>} />
        <Route path="/campanhas/:id" element={<RotaProtegida><SalesCampaignDetail /></RotaProtegida>} />
        <Route path="/campanhas/:id/ranking-equipes" element={<RotaProtegida><CampaignTeamRanking /></RotaProtegida>} />
        <Route path="/admin/saude-navegacao" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><AdminSaudeNavegacao /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="*" element={<PageTransition><RotaCarregavel><NotFound /></RotaCarregavel></PageTransition>} />
    </RotasBase>
  );
};

/** Isolado num componente vazio: muda `document.title`, não renderiza nada. */
function TituloDaAba() {
  useRouteTitle();
  return null;
}

function AnimatedRoutes() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.12, ease: "easeOut" }}
      className="min-h-dvh"
    >
      <RotasDoApp />
    </motion.div>
  );
}

function Rotas() {
  const location = useLocation();
  return (
    <GlobalErrorBoundary>
      <OnboardingTourProvider>
        <ScrollRestorationProvider>
          {/* O Suspense envolvia tambem a cromia global. Como todo <Route>
              aponta para um lazy(), a primeira visita a qualquer rota
              suspendia a arvore inteira e o fallback desmontava a barra
              inferior do mobile, o indicador de offline, os skip links, a
              paleta de comandos e a propria TopLoadingBar - que existe para
              mostrar progresso justamente durante esse carregamento e nunca
              aparecia. Nenhum desses componentes e lazy (sao imports
              estaticos), entao so AnimatedRoutes pode suspender: fechar o
              Suspense em volta dele mantem o comportamento das paginas e
              para de piscar a interface a cada rota nova. */}
          {/* Guarda de formulario com alteracoes nao salvas: Voltar, swipe,
              link da sidebar e Voltar do navegador. */}
          <NavigationGuardProvider>
          <BreadcrumbLabelProvider>
          <TituloDaAba />
          <BadgeDeNotificacoes />
          <TopLoadingBar />
          <OfflineIndicator />
          <AtalhosDePulo />
          <KeyboardShortcutsHelp />
          <CommandPalette />
          <FloatingCommandHint />
          <ToursPadraoRegistrar />
          <TourSpotlight />
          <TourLauncher />
          <MobileGlobalComponents />
          {/* Suspense da raiz (etapa 59): esqueleto no lugar do splash e so
              cobre o que nao esta dentro de PageTransition. As rotas trocadas
              tem key do pathname; desmontar a raiz jogaria fora a cromia e a
              TopLoadingBar. */}
          <Suspense
            fallback={
              <IndicadorAtrasado>
                <AppShellSkeleton />
              </IndicadorAtrasado>
            }
          >
            <AnimatedRoutes />
          </Suspense>
          </BreadcrumbLabelProvider>
          </NavigationGuardProvider>
        </ScrollRestorationProvider>
      </OnboardingTourProvider>
    </GlobalErrorBoundary>
  );
}

/**
 * O app inteiro vive sob um data router: o `useBlocker` da guarda de
 * formulario (alteracoes nao salvas) so existe dentro de uma rota do router,
 * e no BrowserRouter declarativo ele lanca. As rotas do app continuam num
 * <Routes> proprio, montado na rota "*" unica.
 */
// Modulepreload quebrado (deploy no meio da sessao) recarrega uma vez em vez
// de travar a tela inteira (etapa 58).
monitorarPreloadQuebrado();

// Pre-carga em ociosidade das 5 rotas mais usadas (etapa 62): com o chunk ja
// baixado o clique abre sem passar pelo fallback.
prefetchEmOciosidade();

const roteadorApp = createBrowserRouter(
  [{ path: "*", element: <RootLayout /> }],
  // startTransition: a navegacao roda em transicao, entao a tela atual fica
  // na tela enquanto o chunk da tela nova baixa (sem piscar o fallback).
  { future: { v7_startTransition: true, v7_relativeSplatPath: true } },
);

function RootLayout() {
  const location = useLocation();
  return <Rotas key={location.key} />;
}

// Providers fora do data router: nenhum deles navega, e assim a arvore nao
// remonta quando o estado do router muda.
const App = () => (
  <Providers>
    <RouterProvider router={roteadorApp} />
  </Providers>
);

export default App;