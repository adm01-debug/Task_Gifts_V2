import { TopLoadingBar } from "@/components/navigation/TopLoadingBar";
import { Routes, Route, useLocation, useNavigate, Navigate, createBrowserRouter, RouterProvider } from "react-router-dom";
import { motion } from "framer-motion";
import { PageTransition } from "@/components/navigation/PageTransition";
import { OnboardingTourProvider } from "@/contexts/OnboardingTourContext";
import { NavigationGuardProvider } from "@/contexts/NavigationGuardContext";
import { BreadcrumbLabelProvider } from "@/contexts/BreadcrumbLabelContext";
import { KeyboardShortcutsHelp } from "@/components/KeyboardShortcutsHelp";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";
import { MobileBottomNav, NetworkStatusBar } from "@/components/mobile";
import { ScrollToTopFABDaRota, AppShellSkeleton } from "@/components/navigation";
import { AccessibilityProvider, SkipLinks, useAccessibilityOpcoes } from "@/components/accessibility";
import { TourSpotlight, TourLauncher } from "@/components/onboarding";
import { CommandPalette } from "@/components/CommandPalette";
import { FloatingCommandHint } from "@/components/ui/command-trigger";
import { useIsMobile } from "@/hooks/use-mobile";
import { Suspense } from "react";
import { lazyWithRetry, monitorarPreloadQuebrado } from "@/lib/lazyWithRetry";
import { prefetchEmOciosidade } from "@/lib/routeChunks";

import { Shield } from "lucide-react";
import { useScrollRestoration } from "@/hooks/useNavigationHelpers";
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
    </>
  );
}

// Scroll restoration wrapper
function ScrollRestorationProvider({ children }: { children: React.ReactNode }) {
  useScrollRestoration();
   useSwipeNavigation();
  return <>{children}</>;
}

const RotasDoApp = () => {
  const { user } = useAuth();
  const location = useLocation();

  // Sem AnimatePresence/mode="wait": com ele a tela nova só montava depois da
  // saída (250 ms) e ainda animava a entrada. A rota nova monta na hora e
  // anima só a entrada, em <=150 ms (etapa 53).
  return (
    <Routes location={location} key={location.pathname}>
        <Route path="/" element={<ProtectedRoute><PageTransition><Index /></PageTransition></ProtectedRoute>} />
        {/* Durante a verificação do segundo fator a sessão já existe, mas o
            login ainda não está concluído: navegar para "/" aqui deixaria o
            usuário entrar sem o código e desmontaria a tela que o pede. */}
        <Route path="/auth" element={user && !aguardandoSegundoFator() ? <Navigate to={destinoPosLogin(location.search)} replace /> : <PageTransition><Auth /></PageTransition>} />
        <Route path="/forgot-password" element={user ? <Navigate to="/" replace /> : <PageTransition><ForgotPassword /></PageTransition>} />
        <Route path="/reset-password" element={user ? <Navigate to="/" replace /> : <PageTransition><ResetPassword /></PageTransition>} />
        {/* Verificação pública de certificados — acessível sem autenticação. */}
        <Route path="/verificar" element={<PageTransition><CertificateVerify /></PageTransition>} />
        <Route path="/verificar/:code" element={<PageTransition><CertificateVerify /></PageTransition>} />
        <Route path="/security" element={<ProtectedRoute requiredRole="admin"><PageTransition><RateLimitDashboard /></PageTransition></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><PageTransition><Profile /></PageTransition></ProtectedRoute>} />
        <Route path="/manager" element={<ProtectedRoute requiredRole="manager"><PageTransition><ManagerDashboard /></PageTransition></ProtectedRoute>} />
        <Route path="/quest-builder" element={<ProtectedRoute requiredRole="manager"><PageTransition><QuestBuilder /></PageTransition></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute requiredRole="manager"><PageTransition><EngagementReports /></PageTransition></ProtectedRoute>} />
        <Route path="/audit" element={<ProtectedRoute requiredRole="admin"><PageTransition><AuditLogs /></PageTransition></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute requiredRole="admin"><PageTransition><RealTimeAnalytics /></PageTransition></ProtectedRoute>} />
        <Route path="/trails" element={<ProtectedRoute><PageTransition><LearningTrails /></PageTransition></ProtectedRoute>} />
        <Route path="/trails/:id" element={<ProtectedRoute><PageTransition><TrailDetail /></PageTransition></ProtectedRoute>} />
        <Route path="/ponto" element={<ProtectedRoute><PageTransition><Attendance /></PageTransition></ProtectedRoute>} />
        <Route path="/executivo" element={<ProtectedRoute requiredRole="admin"><PageTransition><ExecutiveDashboard /></PageTransition></ProtectedRoute>} />
        <Route path="/feed" element={<ProtectedRoute><PageTransition><SocialFeed /></PageTransition></ProtectedRoute>} />
        <Route path="/conquistas" element={<ProtectedRoute><PageTransition><Achievements /></PageTransition></ProtectedRoute>} />
        <Route path="/estatisticas" element={<ProtectedRoute><PageTransition><PersonalStats /></PageTransition></ProtectedRoute>} />
        <Route path="/loja" element={<ProtectedRoute><PageTransition><Shop /></PageTransition></ProtectedRoute>} />
        <Route path="/eventos/:eventId" element={<ProtectedRoute><PageTransition><SeasonalEventDetail /></PageTransition></ProtectedRoute>} />
        <Route path="/duelos" element={<ProtectedRoute><PageTransition><Duels /></PageTransition></ProtectedRoute>} />
        <Route path="/roleta" element={<ProtectedRoute><PageTransition><LuckyWheelPage /></PageTransition></ProtectedRoute>} />
        <Route path="/roleta/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><LuckyWheelAdmin /></PageTransition></ProtectedRoute>} />
        <Route path="/leilao" element={<ProtectedRoute><PageTransition><AuctionsPage /></PageTransition></ProtectedRoute>} />
        <Route path="/leilao/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><AuctionsAdmin /></PageTransition></ProtectedRoute>} />
        <Route path="/previsoes" element={<ProtectedRoute><PageTransition><PredictionMarketsPage /></PageTransition></ProtectedRoute>} />
        <Route path="/previsoes/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><PredictionAdminPage /></PageTransition></ProtectedRoute>} />
        <Route path="/raspadinha" element={<ProtectedRoute><PageTransition><ScratchCardPage /></PageTransition></ProtectedRoute>} />
        <Route path="/album" element={<ProtectedRoute><PageTransition><CardAlbumPage /></PageTransition></ProtectedRoute>} />
        <Route path="/relampago" element={<ProtectedRoute><PageTransition><LightningQuizPage /></PageTransition></ProtectedRoute>} />
        <Route path="/bingo" element={<ProtectedRoute><PageTransition><BingoPage /></PageTransition></ProtectedRoute>} />
        <Route path="/memoria" element={<ProtectedRoute><PageTransition><MemoryGamePage /></PageTransition></ProtectedRoute>} />
        <Route path="/sequencia" element={<ProtectedRoute><PageTransition><SequenceGamePage /></PageTransition></ProtectedRoute>} />
        <Route path="/tabuleiro" element={<ProtectedRoute><PageTransition><BoardTrailPage /></PageTransition></ProtectedRoute>} />
        <Route path="/pergunta-do-dia" element={<ProtectedRoute><PageTransition><DailyWagerPage /></PageTransition></ProtectedRoute>} />
        <Route path="/sequencia/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><SequenceProcedureAdminPage /></PageTransition></ProtectedRoute>} />
        <Route path="/memoria/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><MemoryDeckAdminPage /></PageTransition></ProtectedRoute>} />
        <Route path="/tabuleiro/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><BoardTrailAdminPage /></PageTransition></ProtectedRoute>} />
        <Route path="/pergunta-do-dia/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><WagerQuestionAdminPage /></PageTransition></ProtectedRoute>} />
        <Route path="/torneios" element={<ProtectedRoute><PageTransition><TournamentsPage /></PageTransition></ProtectedRoute>} />
        <Route path="/guerra-departamentos" element={<ProtectedRoute><PageTransition><DepartmentWarPage /></PageTransition></ProtectedRoute>} />
        <Route path="/chefao" element={<ProtectedRoute><PageTransition><BossBattlePage /></PageTransition></ProtectedRoute>} />
        <Route path="/quiz" element={<ProtectedRoute><PageTransition><DailyQuiz /></PageTransition></ProtectedRoute>} />
        <Route path="/quiz/admin" element={<ProtectedRoute requiredRole="manager"><PageTransition><QuizAdmin /></PageTransition></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><AdminPanel /></PageTransition></ProtectedRoute>} />
        <Route path="/bi" element={<ProtectedRoute requiredRole="manager"><PageTransition><BIDashboard /></PageTransition></ProtectedRoute>} />
        <Route path="/goals" element={<ProtectedRoute><PageTransition><Goals /></PageTransition></ProtectedRoute>} />
        <Route path="/engajamento" element={<ProtectedRoute><PageTransition><ContinuousEngagement /></PageTransition></ProtectedRoute>} />
        <Route path="/engajamento/diagnostico" element={<ProtectedRoute requiredRole="manager"><PageTransition><ClimateDiagnostics /></PageTransition></ProtectedRoute>} />
        <Route path="/engajamento/opinioes" element={<ProtectedRoute><PageTransition><OpinionChannel /></PageTransition></ProtectedRoute>} />
        <Route path="/planos-acao" element={<ProtectedRoute requiredRole="manager"><PageTransition><ActionPlans /></PageTransition></ProtectedRoute>} />
        <Route path="/engajamento/nr1" element={<ProtectedRoute requiredRole="manager"><PageTransition><Nr1Risks /></PageTransition></ProtectedRoute>} />
        <Route path="/checkins" element={<ProtectedRoute requiredRole="manager"><PageTransition><Checkins /></PageTransition></ProtectedRoute>} />
        <Route path="/pdi" element={<ProtectedRoute><PageTransition><Pdi /></PageTransition></ProtectedRoute>} />
        <Route path="/leagues" element={<ProtectedRoute><PageTransition><Leagues /></PageTransition></ProtectedRoute>} />
        <Route path="/mentoria" element={<ProtectedRoute><PageTransition><Mentoria /></PageTransition></ProtectedRoute>} />
        <Route path="/surveys" element={<ProtectedRoute><PageTransition><Surveys /></PageTransition></ProtectedRoute>} />
        <Route path="/clima" element={<ProtectedRoute><PageTransition><ClimateSurveys /></PageTransition></ProtectedRoute>} />
        <Route path="/clima/admin" element={<ProtectedRoute requiredRole="manager"><PageTransition><ClimateSurveyAdmin /></PageTransition></ProtectedRoute>} />
        <Route path="/feedback" element={<ProtectedRoute><PageTransition><Feedback /></PageTransition></ProtectedRoute>} />
        <Route path="/announcements" element={<ProtectedRoute><PageTransition><Announcements /></PageTransition></ProtectedRoute>} />
        <Route path="/security-dashboard" element={<ProtectedRoute requiredRole="admin"><PageTransition><SecurityDashboard /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/permissions" element={<ProtectedRoute requiredRole="admin"><PageTransition><PermissionsAdmin /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/api-keys" element={<ProtectedRoute requiredRole="admin"><PageTransition><ApiKeysAdmin /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/telemetria" element={<ProtectedRoute requiredRole="admin"><PageTransition><AdminTelemetria /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/webhooks" element={<ProtectedRoute requiredRole="admin"><PageTransition><WebhooksAdmin /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/webhooks/executive" element={<ProtectedRoute requiredRole="admin"><PageTransition><WebhooksExecutive /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/security-runbook" element={<ProtectedRoute requiredRole="admin"><PageTransition><SecurityRunbook /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/security-digests" element={<ProtectedRoute requiredRole="admin"><PageTransition><SecurityDigests /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/reliability" element={<ProtectedRoute requiredRole="admin"><PageTransition><ReliabilitySLO /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/error-budget" element={<ProtectedRoute requiredRole="admin"><PageTransition><ErrorBudget /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/burn-rate" element={<ProtectedRoute requiredRole="admin"><PageTransition><BurnRate /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/runbook/:type" element={<ProtectedRoute requiredRole="admin"><PageTransition><Runbook /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/incident-metrics" element={<ProtectedRoute requiredRole="admin"><PageTransition><IncidentMetrics /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/postmortems" element={<ProtectedRoute requiredRole="admin"><PageTransition><Postmortems /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/atributos-demograficos" element={<ProtectedRoute requiredRole="manager"><PageTransition><DemographicAttributesAdmin /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/executive-report" element={<ProtectedRoute requiredRole="admin"><PageTransition><ExecutiveMonthlyReport /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/webhooks/new" element={<ProtectedRoute requiredRole="admin"><PageTransition><WebhookSubscriptionNew /></PageTransition></ProtectedRoute>} />
        <Route path="/admin/webhooks/:id" element={<ProtectedRoute requiredRole="admin"><PageTransition><WebhookSubscriptionDetail /></PageTransition></ProtectedRoute>} />
        <Route path="/loja/admin" element={<ProtectedRoute requiredRole="admin"><PageTransition><ShopAdmin /></PageTransition></ProtectedRoute>} />
        <Route path="/campanhas" element={<ProtectedRoute><PageTransition><SalesCampaigns /></PageTransition></ProtectedRoute>} />
        <Route path="/campanhas/historico" element={<ProtectedRoute><PageTransition><CampaignHistory /></PageTransition></ProtectedRoute>} />
        <Route path="/campanhas/equipes" element={<ProtectedRoute><PageTransition><CampaignTeamsDashboard /></PageTransition></ProtectedRoute>} />
        <Route path="/campanhas/:id" element={<ProtectedRoute><PageTransition><SalesCampaignDetail /></PageTransition></ProtectedRoute>} />
        <Route path="/campanhas/:id/ranking-equipes" element={<ProtectedRoute><PageTransition><CampaignTeamRanking /></PageTransition></ProtectedRoute>} />
        <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
    </Routes>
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
          <SkipLinks />
          <KeyboardShortcutsHelp />
          <CommandPalette />
          <FloatingCommandHint />
          <TourSpotlight />
          <TourLauncher />
          <MobileGlobalComponents />
          {/* Esqueleto (etapa 59) no lugar do splash de tela cheia: o quadro do
              carregamento do chunk passa a ser o mesmo da checagem de auth e
              das paginas — so o miolo muda. */}
          <Suspense fallback={<AppShellSkeleton />}>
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