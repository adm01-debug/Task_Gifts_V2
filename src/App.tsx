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
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";
import { AtualizacaoDoApp } from "@/components/AtualizacaoDoApp";
import { MobileBottomNav, NetworkStatusBar } from "@/components/mobile";
import { ScrollToTopFABDaRota, AppShellSkeleton, IndicadorAtrasado } from "@/components/navigation";
import { SkipLinks, useAccessibilityOpcoes } from "@/components/accessibility";
import { TourSpotlight, TourLauncher } from "@/components/onboarding";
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
import { useAuth } from "@/hooks/useAuth";
import { useRouteTitle } from "@/hooks/useRouteTitle";
import { GlobalErrorBoundary } from "@/components/GlobalErrorBoundary";

// Eagerly loaded routes (critical path)
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import { aguardandoSegundoFator } from "@/lib/pendingTwoFactor";
import { destinoPosLogin } from "@/lib/redirecionamentoSeguro";

// Lazy loaded routes (code splitting)
/** Page de /pages com o mesmo loader do prefetch (src/lib/routeChunks.ts). */
const lazyComCarregador = (pagina: string) =>
  lazyWithRetry(() => import(`./pages/${pagina}.tsx` as string));
const Profile = lazyComCarregador("Profile");
const CertificateVerify = lazyComCarregador("CertificateVerify");
const ManagerDashboard = lazyComCarregador("ManagerDashboard");
const QuestBuilder = lazyComCarregador("QuestBuilder");
const EngagementReports = lazyComCarregador("EngagementReports");
const AuditLogs = lazyComCarregador("AuditLogs");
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
const RateLimitDashboard = lazyComCarregador("RateLimitDashboard");
const SecurityDashboard = lazyComCarregador("SecurityDashboard");
const PermissionsAdmin = lazyComCarregador("PermissionsAdmin");
const ApiKeysAdmin = lazyComCarregador("ApiKeysAdmin");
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
        <Route path="/" element={<ProtectedRoute><PageTransition><RotaCarregavel><Index /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        {/* Durante a verificação do segundo fator a sessão já existe, mas o
            login ainda não está concluído: navegar para "/" aqui deixaria o
            usuário entrar sem o código e desmontaria a tela que o pede. */}
        <Route path="/auth" element={user && !aguardandoSegundoFator() ? <Navigate to={destinoPosLogin(location.search)} replace /> : <PageTransition><RotaCarregavel><Auth /></RotaCarregavel></PageTransition>} />
        <Route path="/forgot-password" element={user ? <Navigate to="/" replace /> : <PageTransition><RotaCarregavel><ForgotPassword /></RotaCarregavel></PageTransition>} />
        <Route path="/reset-password" element={user ? <Navigate to="/" replace /> : <PageTransition><RotaCarregavel><ResetPassword /></RotaCarregavel></PageTransition>} />
        {/* Verificação pública de certificados — acessível sem autenticação. */}
        <Route path="/verificar" element={<PageTransition><RotaCarregavel><CertificateVerify /></RotaCarregavel></PageTransition>} />
        <Route path="/verificar/:code" element={<PageTransition><RotaCarregavel><CertificateVerify /></RotaCarregavel></PageTransition>} />
        <Route path="/security" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><RateLimitDashboard /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><PageTransition><RotaCarregavel><Profile /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/manager" element={<ProtectedRoute requiredRole="manager"><PageTransition><RotaCarregavel><ManagerDashboard /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/quest-builder" element={<ProtectedRoute requiredRole="manager"><PageTransition><RotaCarregavel><QuestBuilder /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute requiredRole="manager"><PageTransition><RotaCarregavel><EngagementReports /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/audit" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><AuditLogs /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><RealTimeAnalytics /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/trails" element={<ProtectedRoute><PageTransition><RotaCarregavel><LearningTrails /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/trails/:id" element={<ProtectedRoute><PageTransition><RotaCarregavel><TrailDetail /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/ponto" element={<ProtectedRoute><PageTransition><RotaCarregavel><Attendance /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/executivo" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><ExecutiveDashboard /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/feed" element={<ProtectedRoute><PageTransition><RotaCarregavel><SocialFeed /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/conquistas" element={<ProtectedRoute><PageTransition><RotaCarregavel><Achievements /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/notificacoes" element={<ProtectedRoute><PageTransition><RotaCarregavel><Notifications /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/estatisticas" element={<ProtectedRoute><PageTransition><RotaCarregavel><PersonalStats /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/loja" element={<ProtectedRoute><PageTransition><RotaCarregavel><Shop /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/eventos/:eventId" element={<ProtectedRoute><PageTransition><RotaCarregavel><SeasonalEventDetail /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/duelos" element={<ProtectedRoute><PageTransition><RotaCarregavel><Duels /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/roleta" element={<ProtectedRoute><PageTransition><RotaCarregavel><LuckyWheelPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/roleta/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><LuckyWheelAdmin /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/leilao" element={<ProtectedRoute><PageTransition><RotaCarregavel><AuctionsPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/leilao/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><AuctionsAdmin /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/previsoes" element={<ProtectedRoute><PageTransition><RotaCarregavel><PredictionMarketsPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/previsoes/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><PredictionAdminPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/raspadinha" element={<ProtectedRoute><PageTransition><RotaCarregavel><ScratchCardPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/album" element={<ProtectedRoute><PageTransition><RotaCarregavel><CardAlbumPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/relampago" element={<ProtectedRoute><PageTransition><RotaCarregavel><LightningQuizPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/bingo" element={<ProtectedRoute><PageTransition><RotaCarregavel><BingoPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/memoria" element={<ProtectedRoute><PageTransition><RotaCarregavel><MemoryGamePage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/sequencia" element={<ProtectedRoute><PageTransition><RotaCarregavel><SequenceGamePage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/tabuleiro" element={<ProtectedRoute><PageTransition><RotaCarregavel><BoardTrailPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/pergunta-do-dia" element={<ProtectedRoute><PageTransition><RotaCarregavel><DailyWagerPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/sequencia/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><SequenceProcedureAdminPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/memoria/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><MemoryDeckAdminPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/tabuleiro/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><BoardTrailAdminPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/pergunta-do-dia/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><WagerQuestionAdminPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/torneios" element={<ProtectedRoute><PageTransition><RotaCarregavel><TournamentsPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/guerra-departamentos" element={<ProtectedRoute><PageTransition><RotaCarregavel><DepartmentWarPage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/chefao" element={<ProtectedRoute><PageTransition><RotaCarregavel><BossBattlePage /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/quiz" element={<ProtectedRoute><PageTransition><RotaCarregavel><DailyQuiz /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/quiz/admin" element={<ProtectedRoute requiredRole="manager"><PageTransition><RotaCarregavel><QuizAdmin /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><AdminPanel /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/bi" element={<ProtectedRoute requiredRole="manager"><PageTransition><RotaCarregavel><BIDashboard /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/goals" element={<ProtectedRoute><PageTransition><RotaCarregavel><Goals /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/engajamento" element={<ProtectedRoute><PageTransition><RotaCarregavel><ContinuousEngagement /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/engajamento/diagnostico" element={<ProtectedRoute requiredRole="manager"><PageTransition><RotaCarregavel><ClimateDiagnostics /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/engajamento/opinioes" element={<ProtectedRoute><PageTransition><RotaCarregavel><OpinionChannel /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/planos-acao" element={<ProtectedRoute requiredRole="manager"><PageTransition><RotaCarregavel><ActionPlans /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/engajamento/nr1" element={<ProtectedRoute requiredRole="manager"><PageTransition><RotaCarregavel><Nr1Risks /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/checkins" element={<ProtectedRoute requiredRole="manager"><PageTransition><RotaCarregavel><Checkins /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/pdi" element={<ProtectedRoute><PageTransition><RotaCarregavel><Pdi /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/leagues" element={<ProtectedRoute><PageTransition><RotaCarregavel><Leagues /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/mentoria" element={<ProtectedRoute><PageTransition><RotaCarregavel><Mentoria /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/surveys" element={<ProtectedRoute><PageTransition><RotaCarregavel><Surveys /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/clima" element={<ProtectedRoute><PageTransition><RotaCarregavel><ClimateSurveys /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/clima/admin" element={<ProtectedRoute requiredRole="manager"><PageTransition><RotaCarregavel><ClimateSurveyAdmin /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/feedback" element={<ProtectedRoute><PageTransition><RotaCarregavel><Feedback /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/announcements" element={<ProtectedRoute><PageTransition><RotaCarregavel><Announcements /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/security-dashboard" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><SecurityDashboard /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/permissions" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><PermissionsAdmin /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/api-keys" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><ApiKeysAdmin /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/telemetria" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><AdminTelemetria /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/saude-navegacao" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><AdminSaudeNavegacao /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/webhooks" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><WebhooksAdmin /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/webhooks/executive" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><WebhooksExecutive /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/security-runbook" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><SecurityRunbook /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/security-digests" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><SecurityDigests /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/reliability" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><ReliabilitySLO /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/error-budget" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><ErrorBudget /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/burn-rate" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><BurnRate /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/runbook/:type" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><Runbook /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/incident-metrics" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><IncidentMetrics /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/postmortems" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><Postmortems /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/atributos-demograficos" element={<ProtectedRoute requiredRole="manager"><PageTransition><RotaCarregavel><DemographicAttributesAdmin /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/executive-report" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><ExecutiveMonthlyReport /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/webhooks/new" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><WebhookSubscriptionNew /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/admin/webhooks/:id" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><WebhookSubscriptionDetail /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/loja/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><RotaCarregavel><ShopAdmin /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/campanhas" element={<ProtectedRoute><PageTransition><RotaCarregavel><SalesCampaigns /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/campanhas/historico" element={<ProtectedRoute><PageTransition><RotaCarregavel><CampaignHistory /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/campanhas/equipes" element={<ProtectedRoute><PageTransition><RotaCarregavel><CampaignTeamsDashboard /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/campanhas/:id" element={<ProtectedRoute><PageTransition><RotaCarregavel><SalesCampaignDetail /></RotaCarregavel></PageTransition></ProtectedRoute>} />
        <Route path="/campanhas/:id/ranking-equipes" element={<ProtectedRoute><PageTransition><RotaCarregavel><CampaignTeamRanking /></RotaCarregavel></PageTransition></ProtectedRoute>} />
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
      className="min-h-screen"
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
          <TopLoadingBar />
          <OfflineIndicator />
          <AtalhosDePulo />
          <KeyboardShortcutsHelp />
          <CommandPalette />
          <FloatingCommandHint />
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