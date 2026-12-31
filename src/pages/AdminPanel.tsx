import { lazy, Suspense, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Building2, HelpCircle, ShoppingBag, BookOpen, Settings, Shield, LayoutDashboard, Award, ChevronRight, Search, Activity, BarChart3, Lock, KeyRound, Gavel, ListOrdered, CalendarDays, FileWarning, ClipboardList, ArchiveRestore, Database } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent } from "@/components/ui/tabs";
 import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";
import { PageWrapper } from "@/components/PageWrapper";
import { SEOHead } from "@/components/SEOHead";
import { useSEO } from "@/hooks/useSEO";
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const UsersManager = lazy(() => import("@/components/admin/UsersManager").then((m) => ({ default: m.UsersManager })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const DepartmentsManager = lazy(() => import("@/components/admin/DepartmentsManager").then((m) => ({ default: m.DepartmentsManager })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const OrganizationSettings = lazy(() => import("@/components/admin/OrganizationSettings").then((m) => ({ default: m.OrganizationSettings })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const AdminChangeHistory = lazy(() => import("@/components/admin/AdminChangeHistory").then((m) => ({ default: m.AdminChangeHistory })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const AdminMetricsDashboard = lazy(() => import("@/components/admin/AdminMetricsDashboard").then((m) => ({ default: m.AdminMetricsDashboard })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const AdminAlertsPanel = lazy(() => import("@/components/admin/AdminAlertsPanel").then((m) => ({ default: m.AdminAlertsPanel })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const LeaguesManager = lazy(() => import("@/components/admin/LeaguesManager").then((m) => ({ default: m.LeaguesManager })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const GoalsManager = lazy(() => import("@/components/admin/GoalsManager").then((m) => ({ default: m.GoalsManager })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const SurveyCreator = lazy(() => import("@/components/admin/SurveyCreator").then((m) => ({ default: m.SurveyCreator })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const FeedbackCycleManager = lazy(() => import("@/components/admin/FeedbackCycleManager").then((m) => ({ default: m.FeedbackCycleManager })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const AnnouncementPublisher = lazy(() => import("@/components/admin/AnnouncementPublisher").then((m) => ({ default: m.AnnouncementPublisher })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const CelebrationManager = lazy(() => import("@/components/admin/CelebrationManager").then((m) => ({ default: m.CelebrationManager })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const MoodAnalytics = lazy(() => import("@/components/admin/MoodAnalytics").then((m) => ({ default: m.MoodAnalytics })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const PositionsManager = lazy(() => import("@/components/admin/PositionsManager").then((m) => ({ default: m.PositionsManager })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const PenaltyRulesManager = lazy(() => import("@/components/admin/PenaltyRulesManager").then((m) => ({ default: m.PenaltyRulesManager })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const NineBoxMatrix = lazy(() => import("@/components/admin/NineBoxMatrix").then((m) => ({ default: m.NineBoxMatrix })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const DevelopmentPlanManager = lazy(() => import("@/components/admin/DevelopmentPlanManager").then((m) => ({ default: m.DevelopmentPlanManager })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const ENPSDashboard = lazy(() => import("@/components/admin/ENPSDashboard").then((m) => ({ default: m.ENPSDashboard })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const PDIAlertsPanel = lazy(() => import("@/components/admin/PDIAlertsPanel").then((m) => ({ default: m.PDIAlertsPanel })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const IpWhitelistManager = lazy(() => import("@/components/admin/IpWhitelistManager").then((m) => ({ default: m.IpWhitelistManager })));
const BadgesETitulosAdmin = lazy(() => import("@/components/admin/BadgesETitulosAdmin").then((m) => ({ default: m.BadgesETitulosAdmin })));
const NotificationTemplatesAdmin = lazy(() => import("@/components/admin/NotificationTemplatesAdmin").then((m) => ({ default: m.NotificationTemplatesAdmin })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const MensagensColaboradores = lazy(() => import("@/components/admin/MensagensColaboradores").then((m) => ({ default: m.MensagensColaboradores })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const RBACDashboard = lazy(() => import("@/components/rbac").then((m) => ({ default: m.RBACDashboard })));
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
// Aba carregada sob demanda: o JS de cada gerenciador s? entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const TarefaPontuacaoManager = lazy(() => import("@/components/admin/TarefaPontuacaoManager").then((m) => ({ default: m.TarefaPontuacaoManager })));
const PasswordResetApprovalPanel = lazy(() => import("@/components/admin/PasswordResetApprovalPanel").then((m) => ({ default: m.PasswordResetApprovalPanel })));
import { useContadoresAdmin } from "@/hooks/useContadoresAdmin";
import { useFuseSearch, SEARCH_PRESETS } from "@/hooks/useFuseSearch";
 import { PageShell } from "@/components/navigation";
import { useUrlState } from "@/hooks/useUrlState";
import { AdminTabsList } from "@/components/admin/AdminTabsList";
// Aba carregada sob demanda: o JS de cada gerenciador só entra no
// bundle quando o gestor abre a aba correspondente (etapa 129).
const SaudeDaEconomia = lazy(() => import("@/components/admin/economia/SaudeDaEconomia").then((m) => ({ default: m.SaudeDaEconomia })));

interface QuickLinkProps {
  icon: React.ElementType;
  title: string;
  description: string;
  href: string;
  badge?: string;
  color: string;
}

const QuickLink = ({ icon: Icon, title, description, href, badge, color }: QuickLinkProps) => {
  const navigate = useNavigate();
  return (
    <motion.div whileHover={{ scale: 1.02, y: -2 }} whileTap={{ scale: 0.98 }}>
      <Card className="h-full border-border/50 transition-colors duration-200 hover:border-primary/40 group">
        <button
          type="button"
          onClick={() => navigate(href)}
          className="w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}15` }}>
              <Icon className="h-4 w-4" style={{ color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-foreground">{title}</h3>
                {badge && <Badge variant="secondary" className="text-xs">{badge}</Badge>}
              </div>
              <p className="truncate text-xs text-muted-foreground">{description}</p>
            </div>
            <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
          </div>
        </button>
      </Card>
    </motion.div>
  );
};

const ABAS_ADMIN = [
  "overview",
  "metrics",
  "economy",
  "users",
  "departments",
  "organization",
  "alerts",
  "pdi-alerts",
  "history",
  "leagues",
  "goals",
  "surveys",
  "feedback",
  "announcements",
  "celebrations",
  "mood",
  "positions",
  "penalties",
  "ninebox",
  "pdi",
  "enps",
  "ip-whitelist",
  "badges",
  "notificacoes",
  "mensagens",
  "tarefas",
  "rbac",
  "password-reset",
] as const;

/** Fallback das abas carregadas sob demanda: espaço reservado, sem salto de layout. */
function AbaCarregando() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[240px] items-center justify-center text-sm text-muted-foreground"
    >
      Carregando painel…
    </div>
  );
}

function AdminPanelContent() {
  // Aba na URL (?tab=seguranca): o Voltar de uma subpagina volta para a
  // mesma aba e o link fica compartilhavel com o suporte.
  const [activeTab, setActiveTab] = useUrlState("tab", "overview", ABAS_ADMIN);
  const [searchQuery, setSearchQuery] = useState("");
  const { data: contadores } = useContadoresAdmin({ enabled: activeTab === "overview" });

  const stats = {
    users: contadores?.usuarios ?? 0,
    departments: contadores?.departamentos ?? 0,
    rewards: contadores?.recompensas ?? 0,
    questions: contadores?.perguntas ?? 0,
    trails: contadores?.trilhas ?? 0,
  };

  const quickLinks: QuickLinkProps[] = [
    { icon: HelpCircle, title: "Perguntas do quiz", description: "Gerenciar perguntas e gerar com IA", href: "/quiz/admin", badge: `${stats.questions}`, color: "#6366f1" },
    { icon: ShoppingBag, title: `Loja — painel`, description: "Produtos, promoções e pedidos", href: "/loja/admin", badge: `${stats.rewards}`, color: "#10b981" },
    { icon: BookOpen, title: "Trilhas de aprendizado", description: "Criar e gerenciar trilhas", href: "/trails", badge: `${stats.trails}`, color: "#f59e0b" },
    { icon: LayoutDashboard, title: "Dashboard gestor", description: "Visão geral da equipe", href: "/manager", color: "#8b5cf6" },
    { icon: Award, title: "Dashboard executivo", description: "Métricas e kPIs c-Level", href: "/executivo", color: "#ec4899" },
    { icon: Shield, title: "Logs de auditoria", description: "Histórico de ações do sistema", href: "/audit", color: "#64748b" },
    { icon: ArchiveRestore, title: "Registros excluídos", description: "O que foi apagado, por quem, e voltar atrás", href: "/admin/registros-excluidos", color: "#64748b" },
    { icon: Database, title: "Liberações de banco", description: "Quem liberou cada mudança de estrutura em produção", href: "/admin/liberacoes-de-banco", color: "hsl(var(--muted-foreground) / 0.08)" },
    { icon: Activity, title: "Monitoramento de integrações", description: "Métricas de entrega, latência P95/P99 (24h)", href: "/admin/webhooks", color: "#0ea5e9" },
    { icon: BarChart3, title: "Telemetria", description: "Queries lentas e métricas de performance", href: "/admin/telemetria", color: "#14b8a6" },
    { icon: BarChart3, title: "Saúde da navegação", description: "Onde as pessoas se perdem entre as telas", href: "/admin/saude-navegacao", color: "#0ea5e9" },
    { icon: Lock, title: "Permissões & papéis", description: "Gerenciar cargos de acesso e permissões", href: "/admin/permissions", color: "#a855f7" },
    { icon: KeyRound, title: "Chaves de API", description: "Emitir, rotacionar e revogar credenciais externas", href: "/admin/api-keys", color: "#f59e0b" },
    { icon: KeyRound, title: "Chaves da porta 360", description: "Quem lê os números do Gifts pelo Promo 360", href: "/admin/chaves-360", color: "hsl(var(--chart-5))" },
    { icon: Gavel, title: "Leilão de recompensas", description: "Lotes, lances e arremates do leilão", href: "/leilao/admin", color: "#f97316" },
    { icon: ListOrdered, title: "Sequência de procedimentos", description: "Gerar e revisar sequências de procedimentos", href: "/sequencia/admin", color: "#22c55e" },
    { icon: CalendarDays, title: "Pergunta do dia", description: "Banco de perguntas e apostas diárias", href: "/pergunta-do-dia/admin", color: "#eab308" },
    { icon: FileWarning, title: "Postmortems de incidentes", description: "Análise pós-incidente e ações corretivas", href: "/admin/postmortems", color: "#ef4444" },
        { icon: ClipboardList, title: "Perfil demográfico", description: "Atributos dos colaboradores e respostas coletadas", href: "/admin/atributos-demograficos", color: "#06b6d4" },
  ];

  const searchResults = useFuseSearch(quickLinks, ['title', 'description'], searchQuery, { ...SEARCH_PRESETS.commands, limit: 20 });
  const filteredLinks = searchResults.map(r => r.item);
  const seo = useSEO();

   return (
     <PageShell
       margemPropria
       title="Painel administrativo"
       subtitle="Gerenciamento centralizado da plataforma"
       icon={<Settings className="h-6 w-6" />}
       largura="larga"
     >
       <PageWrapper pageName="Painel administrativo">
         <SEOHead {...seo} />
         <div className="bg-background">
 
           <div className="container max-w-7xl mx-auto px-4 py-6 space-y-6">
             <Tabs value={activeTab} onValueChange={setActiveTab}>
            <AdminTabsList />

            <TabsContent value="overview" className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {[
                  { label: "Usuários", value: stats.users, color: "#6366f1", icon: Users },
                  { label: "Departamentos", value: stats.departments, color: "#10b981", icon: Building2 },
                  { label: "Recompensas", value: stats.rewards, color: "#f59e0b", icon: ShoppingBag },
                  { label: "Perguntas", value: stats.questions, color: "#ec4899", icon: HelpCircle },
                  { label: "Trilhas", value: stats.trails, color: "#8b5cf6", icon: BookOpen },
                ].map((stat, index) => (
                  <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }}>
                    <Card className="border-border/50"><CardContent className="p-4"><div className="flex items-center gap-3"><div className="p-2 rounded-lg" style={{ backgroundColor: `${stat.color}15` }}><stat.icon className="w-4 h-4" style={{ color: stat.color }} /></div><div><p className="text-2xl font-bold">{stat.value}</p><p className="text-xs text-muted-foreground">{stat.label}</p></div></div></CardContent></Card>
                  </motion.div>
                ))}
              </div>
              <Card className="border-border/50">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div><CardTitle>Acesso rápido</CardTitle><CardDescription>Navegue para outras áreas administrativas</CardDescription></div>
                    <div className="relative w-64"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input placeholder="Buscar..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10" /></div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    <AnimatePresence mode="popLayout">
                      {filteredLinks.map((link, index) => (
                        <motion.div key={link.href} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ delay: index * 0.03 }}>
                          <QuickLink {...link} />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="metrics"><Suspense fallback={<AbaCarregando />}><AdminMetricsDashboard /></Suspense></TabsContent>
            <TabsContent value="economy"><Suspense fallback={<AbaCarregando />}><SaudeDaEconomia /></Suspense></TabsContent>
            <TabsContent value="users"><Suspense fallback={<AbaCarregando />}><UsersManager /></Suspense></TabsContent>
            <TabsContent value="departments"><Suspense fallback={<AbaCarregando />}><DepartmentsManager /></Suspense></TabsContent>
            <TabsContent value="organization"><Suspense fallback={<AbaCarregando />}><OrganizationSettings /></Suspense></TabsContent>
            <TabsContent value="alerts"><Suspense fallback={<AbaCarregando />}><AdminAlertsPanel /></Suspense></TabsContent>
            <TabsContent value="pdi-alerts"><Suspense fallback={<AbaCarregando />}><PDIAlertsPanel /></Suspense></TabsContent>
            <TabsContent value="history"><Suspense fallback={<AbaCarregando />}><AdminChangeHistory /></Suspense></TabsContent>
            <TabsContent value="leagues"><Suspense fallback={<AbaCarregando />}><LeaguesManager /></Suspense></TabsContent>
            <TabsContent value="goals"><Suspense fallback={<AbaCarregando />}><GoalsManager /></Suspense></TabsContent>
            <TabsContent value="surveys"><Suspense fallback={<AbaCarregando />}><SurveyCreator /></Suspense></TabsContent>
            <TabsContent value="feedback"><Suspense fallback={<AbaCarregando />}><FeedbackCycleManager /></Suspense></TabsContent>
            <TabsContent value="announcements"><Suspense fallback={<AbaCarregando />}><AnnouncementPublisher /></Suspense></TabsContent>
            <TabsContent value="celebrations"><Suspense fallback={<AbaCarregando />}><CelebrationManager /></Suspense></TabsContent>
            <TabsContent value="mood"><Suspense fallback={<AbaCarregando />}><MoodAnalytics /></Suspense></TabsContent>
            <TabsContent value="positions"><Suspense fallback={<AbaCarregando />}><PositionsManager /></Suspense></TabsContent>
            <TabsContent value="penalties"><Suspense fallback={<AbaCarregando />}><PenaltyRulesManager /></Suspense></TabsContent>
            <TabsContent value="ninebox"><Suspense fallback={<AbaCarregando />}><NineBoxMatrix /></Suspense></TabsContent>
            <TabsContent value="pdi"><Suspense fallback={<AbaCarregando />}><DevelopmentPlanManager /></Suspense></TabsContent>
            <TabsContent value="enps"><Suspense fallback={<AbaCarregando />}><ENPSDashboard /></Suspense></TabsContent>
            <TabsContent value="ip-whitelist"><Suspense fallback={<AbaCarregando />}><IpWhitelistManager /></Suspense></TabsContent>
            <TabsContent value="badges"><Suspense fallback={<AbaCarregando />}><BadgesETitulosAdmin /></Suspense></TabsContent>
            <TabsContent value="notificacoes"><Suspense fallback={<AbaCarregando />}><NotificationTemplatesAdmin /></Suspense></TabsContent>
            <TabsContent value="mensagens"><Suspense fallback={<AbaCarregando />}><MensagensColaboradores /></Suspense></TabsContent>
            <TabsContent value="tarefas"><Suspense fallback={<AbaCarregando />}><TarefaPontuacaoManager /></Suspense></TabsContent>
            <TabsContent value="rbac"><Suspense fallback={<AbaCarregando />}><RBACDashboard /></Suspense></TabsContent>
            <TabsContent value="password-reset"><Suspense fallback={<AbaCarregando />}><PasswordResetApprovalPanel /></Suspense></TabsContent>
             </Tabs>
           </div>
         </div>
       </PageWrapper>
     </PageShell>
   );
}

export default function AdminPanel() {
  return <ProtectedRoute requiredRole="admin"><AdminPanelContent /></ProtectedRoute>;
}
