/**
 * Loaders dos chunks de rota (etapa 62).
 *
 * Chave = caminho da rota sem parametro ("/trails/:id" vira "/trails").
 * Caminhos sao relativos a este arquivo (src/lib) — por isso "../pages".
 * Mesmo objeto usado pelo lazy() das rotas (App.tsx) e pelo prefetch por
 * intencao (hover/foco/touchstart na sidebar e na barra inferior) e pela
 * pre-carga em ociosidade das 5 rotas mais usadas. O Vite deduplica: o
 * import() repetido reaproveita o chunk ja pedido.
 */
export type CarregadorDeRota = () => Promise<unknown>;

export const carregadoresPorRota: Record<string, CarregadorDeRota> = {
  "/admin": () => import("../pages/AdminPanel"),
  "/admin/api-keys": () => import("../pages/ApiKeysAdmin"),
  "/admin/chaves-360": () => import("../pages/ChavesIndicadores360"),
  "/admin/atributos-demograficos": () => import("../pages/DemographicAttributesAdmin"),
  "/admin/burn-rate": () => import("../pages/BurnRate"),
  "/admin/error-budget": () => import("../pages/ErrorBudget"),
  "/admin/executive-report": () => import("../pages/ExecutiveMonthlyReport"),
  "/admin/incident-metrics": () => import("../pages/IncidentMetrics"),
  "/admin/permissions": () => import("../pages/PermissionsAdmin"),
  "/admin/postmortems": () => import("../pages/Postmortems"),
  "/admin/reliability": () => import("../pages/ReliabilitySLO"),
  "/admin/runbook": () => import("../pages/Runbook"),
  "/admin/security-digests": () => import("../pages/SecurityDigests"),
  "/admin/security-runbook": () => import("../pages/SecurityRunbook"),
  "/admin/telemetria": () => import("../pages/AdminTelemetria"),
  "/admin/saude-navegacao": () => import("../pages/AdminSaudeNavegacao"),
  "/admin/webhooks": () => import("../pages/WebhooksAdmin"),
  "/admin/webhooks/executive": () => import("../pages/WebhooksExecutive"),
  "/admin/webhooks/new": () => import("../pages/WebhookSubscriptionNew"),
  "/album": () => import("../pages/CardAlbumPage"),
  "/analytics": () => import("../pages/RealTimeAnalytics"),
  "/announcements": () => import("../pages/Announcements"),
  "/audit": () => import("../pages/AuditLogs"),
  "/admin/registros-excluidos": () => import("../pages/RegistrosExcluidos"),
  "/admin/pesos-de-tarefa": () => import("../pages/PesosDeTarefa"),
  "/admin/liberacoes-de-banco": () => import("../pages/LiberacoesDeBanco"),
  "/bi": () => import("../pages/BIDashboard"),
  "/bingo": () => import("../pages/BingoPage"),
  "/campanhas": () => import("../pages/CampaignTeamRanking"),
  "/campanhas/equipes": () => import("../pages/CampaignTeamsDashboard"),
  "/campanhas/historico": () => import("../pages/CampaignHistory"),
  "/checkins": () => import("../pages/Checkins"),
  "/chefao": () => import("../pages/BossBattlePage"),
  "/clima": () => import("../pages/ClimateSurveys"),
  "/clima/admin": () => import("../pages/ClimateSurveyAdmin"),
  "/conquistas": () => import("../pages/Achievements"),
  "/duelos": () => import("../pages/Duels"),
  "/engajamento": () => import("../pages/ContinuousEngagement"),
  "/engajamento/diagnostico": () => import("../pages/ClimateDiagnostics"),
  "/engajamento/nr1": () => import("../pages/Nr1Risks"),
  "/engajamento/opinioes": () => import("../pages/OpinionChannel"),
  "/notificacoes": () => import("../pages/Notifications"),
  "/estatisticas": () => import("../pages/PersonalStats"),
  "/eventos": () => import("../pages/SeasonalEventDetail"),
  "/executivo": () => import("../pages/ExecutiveDashboard"),
  "/feed": () => import("../pages/SocialFeed"),
  "/feedback": () => import("../pages/Feedback"),
  "/forgot-password": () => import("../pages/ForgotPassword"),
  "/goals": () => import("../pages/Goals"),
  "/guerra-departamentos": () => import("../pages/DepartmentWarPage"),
  "/leagues": () => import("../pages/Leagues"),
  "/leilao": () => import("../pages/AuctionsPage"),
  "/leilao/admin": () => import("../pages/AuctionsAdmin"),
  "/loja": () => import("../pages/Shop"),
  "/loja/admin": () => import("../pages/ShopAdmin"),
  "/manager": () => import("../pages/ManagerDashboard"),
  "/memoria": () => import("../pages/MemoryGamePage"),
  "/minhas-missoes": () => import("../pages/MinhasMissoes"),
  "/minhas-tarefas": () => import("../pages/MinhasTarefas"),
  "/memoria/admin": () => import("../pages/MemoryDeckAdminPage"),
  "/mentoria": () => import("../pages/Mentoria"),
  "/pdi": () => import("../pages/Pdi"),
  "/competencias/admin": () => import("../pages/CompetenciasAdmin"),
  "/pergunta-do-dia": () => import("../pages/DailyWagerPage"),
  "/pergunta-do-dia/admin": () => import("../pages/WagerQuestionAdminPage"),
  "/planos-acao": () => import("../pages/ActionPlans"),
  "/ponto": () => import("../pages/Attendance"),
  "/previsoes": () => import("../pages/PredictionMarketsPage"),
  "/previsoes/admin": () => import("../pages/PredictionAdminPage"),
  "/profile": () => import("../pages/Profile"),
  "/quest-builder": () => import("../pages/QuestBuilder"),
  "/quiz": () => import("../pages/DailyQuiz"),
  "/quiz/admin": () => import("../pages/QuizAdmin"),
  "/raspadinha": () => import("../pages/ScratchCardPage"),
  "/relampago": () => import("../pages/LightningQuizPage"),
  "/reports": () => import("../pages/EngagementReports"),
  "/reset-password": () => import("../pages/ResetPassword"),
  "/roleta": () => import("../pages/LuckyWheelPage"),
  "/roleta/admin": () => import("../pages/LuckyWheelAdmin"),
  "/missoes/admin": () => import("../pages/MissoesDepartamentoAdmin"),
  "/security": () => import("../pages/SecurityDashboard"),
  "/sequencia": () => import("../pages/SequenceGamePage"),
  "/sequencia/admin": () => import("../pages/SequenceProcedureAdminPage"),
  "/surveys": () => import("../pages/Surveys"),
  "/tabuleiro": () => import("../pages/BoardTrailPage"),
  "/tabuleiro/admin": () => import("../pages/BoardTrailAdminPage"),
  "/torneios": () => import("../pages/TournamentsPage"),
  "/trails": () => import("../pages/LearningTrails"),
  "/verificar": () => import("../pages/CertificateVerify"),
};

/** Rotas pre-carregadas quando o navegador fica ocioso (as mais usadas). */
export const ROTAS_MAIS_USADAS = ["/loja", "/trails", "/feed", "/conquistas", "/leagues"];

const jaPedidos = new Set<string>();

/** Rede economica ou celular em 2G/3G: nao gasta dados com prefetch. */
function prefetchDesligado(): boolean {
  if (typeof navigator === "undefined") return true;
  const conexao = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (conexao?.saveData) return true;
  return conexao?.effectiveType === "slow-2g" || conexao?.effectiveType === "2g";
}

/**
 * Baixa o chunk da rota antes do clique. Ignora rota inexistente, rota ja
 * pedida e rede economica. Nunca lanca: prefetch e oportunidade, nao tarefa.
 */
export function prefetchRoute(caminho: string | undefined | null): void {
  if (!caminho || jaPedidos.has(caminho) || prefetchDesligado()) return;
  // /trails/123 usa o chunk de /trails; /admin/telemetria tem chunk proprio.
  const segmentos = caminho.split("?")[0].split("#")[0].split("/").filter(Boolean);
  const primeiro = "/" + (segmentos[0] ?? "");
  const doisSegmentos = "/" + segmentos.slice(0, 2).join("/");
  const carregador =
    carregadoresPorRota[primeiro] ?? (segmentos.length > 1 ? carregadoresPorRota[doisSegmentos] : undefined);
  if (!carregador) return;
  jaPedidos.add(caminho);
  void Promise.resolve()
    .then(carregador)
    .catch(() => jaPedidos.delete(caminho));
}

/**
 * Pre-carrega em ociosidade as rotas mais abertas. Chamado uma vez pelo App;
 * devolve a funcao de cancelamento caso o app desmonte.
 */
export function prefetchEmOciosidade(): () => void {
  if (typeof window === "undefined") return () => {};
  if (prefetchDesligado()) return () => {};
  let cancelado = false;
  const janela = window as Window & {
    requestIdleCallback?: (cb: () => void, opcoes?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  const rodar = () => {
    if (cancelado) return;
    ROTAS_MAIS_USADAS.forEach((rota) => prefetchRoute(rota));
  };
  if (janela.requestIdleCallback) {
    const id = janela.requestIdleCallback(rodar, { timeout: 4000 });
    return () => {
      cancelado = true;
      janela.cancelIdleCallback?.(id);
    };
  }
  const timer = window.setTimeout(rodar, 2000);
  return () => {
    cancelado = true;
    window.clearTimeout(timer);
  };
}
