import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { format, subDays, startOfDay, endOfDay, eachHourOfInterval, eachDayOfInterval } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Radio, RefreshCw, BarChart3 } from "lucide-react";
import { AnalyticsChartTabs } from "@/components/analytics/AnalyticsChartTabs";
import { AnalyticsStatsCards } from "@/components/analytics/AnalyticsStatsCards";
import { ActivityByTypeCard } from "@/components/analytics/ActivityByTypeCard";
import { MostActiveUsersCard } from "@/components/analytics/MostActiveUsersCard";
import { FlowFunnelCard } from "@/components/analytics/FlowFunnelCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageWrapper } from "@/components/PageWrapper";
import { SEOHead } from "@/components/SEOHead";
import { ErrorState } from "@/components/ui/error-state";
import { useSEO } from "@/hooks/useSEO";
import { useRecentAuditLogs, AuditAction } from "@/hooks/useAudit";
import { useProfiles } from "@/hooks/useProfiles";
import { PageShell } from "@/components/navigation";
import { supabase } from "@/integrations/supabase/client";

const actionCategories: Record<string, AuditAction[]> = {
  auth: ["user_signup", "user_login"],
  quests: ["quest_created", "quest_updated", "quest_deleted", "quest_assigned", "quest_completed"],
  kudos: ["kudos_given", "kudos_received"],
  progression: ["xp_gained", "level_up", "coins_earned", "coins_spent", "streak_updated"],
  achievements: ["achievement_unlocked"],
  team: ["department_created", "department_updated", "team_member_added", "team_member_removed"],
  roles: ["role_assigned", "role_removed"],
};

const categoryColors: Record<string, string> = {
  auth: "#6366f1", quests: "#10b981", kudos: "#f59e0b", progression: "#8b5cf6",
  achievements: "#ec4899", team: "#06b6d4", roles: "#f97316",
};

const categoryLabels: Record<string, string> = {
  auth: "Autenticação", quests: "Missões", kudos: "Kudos", progression: "Progressão",
  achievements: "Conquistas", team: "Equipes", roles: "Cargos",
};

export default function RealTimeAnalytics() {
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [isLive, setIsLive] = useState(true);
  const { data: auditLogs = [], refetch, isError: erroAuditoria } = useRecentAuditLogs(1000);
  const { data: profiles = [] } = useProfiles();

  useEffect(() => {
    if (!isLive) return;
    const channel = supabase.channel("audit-realtime").on("postgres_changes", { event: "INSERT", schema: "public", table: "audit_logs" }, () => { refetch(); setLastUpdate(new Date()); }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [isLive, refetch]);

  useEffect(() => {
    if (!isLive) return;
    // O realtime acima já atualiza a cada INSERT; este intervalo é só a rede de
    // segurança para quando o canal cair (300 s, não 30 s). Trazer 1000 linhas
    // de audit_logs a cada 30 s por aba aberta era o maior custo da tela.
    const interval = setInterval(() => { refetch(); setLastUpdate(new Date()); }, 300_000);
    return () => clearInterval(interval);
  }, [isLive, refetch]);

  const hourlyData = useMemo(() => {
    const now = new Date();
    const hours = eachHourOfInterval({ start: subDays(now, 1), end: now });
    return hours.map((hour) => {
      const hourEnd = new Date(hour.getTime() + 3600000);
      const logsInHour = auditLogs.filter((l) => { const d = new Date(l.created_at); return d >= hour && d < hourEnd; });
      const cc: Record<string, number> = {};
      Object.keys(actionCategories).forEach((cat) => { cc[cat] = logsInHour.filter((l) => actionCategories[cat].includes(l.action)).length; });
      return { time: format(hour, "HH:mm"), hour: format(hour, "HH'h'"), total: logsInHour.length, ...cc };
    });
  }, [auditLogs]);

  const dailyData = useMemo(() => {
    const now = new Date();
    const days = eachDayOfInterval({ start: subDays(now, 6), end: now });
    return days.map((day) => {
      const logsInDay = auditLogs.filter((l) => { const d = new Date(l.created_at); return d >= startOfDay(day) && d <= endOfDay(day); });
      const cc: Record<string, number> = {};
      Object.keys(actionCategories).forEach((cat) => { cc[cat] = logsInDay.filter((l) => actionCategories[cat].includes(l.action)).length; });
      return { day: format(day, "EEE", { locale: ptBR }), date: format(day, "dd/MM"), total: logsInDay.length, ...cc };
    });
  }, [auditLogs]);

  const activityByType = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.keys(actionCategories).forEach((cat) => { counts[cat] = auditLogs.filter((l) => actionCategories[cat].includes(l.action)).length; });
    return Object.entries(counts).map(([category, count]) => ({ category, label: categoryLabels[category], count, color: categoryColors[category] })).sort((a, b) => b.count - a.count);
  }, [auditLogs]);

  const mostActiveUsers = useMemo(() => {
    const uc: Record<string, number> = {};
    auditLogs.forEach((l) => { uc[l.user_id] = (uc[l.user_id] || 0) + 1; });
    return Object.entries(uc).map(([userId, count]) => ({ userId, count, profile: profiles.find((p) => p.id === userId) })).sort((a, b) => b.count - a.count).slice(0, 5);
  }, [auditLogs, profiles]);

  const stats = useMemo(() => {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);
    const today = startOfDay(now);
    const logsLastHour = auditLogs.filter((l) => new Date(l.created_at) >= oneHourAgo);
    const logsToday = auditLogs.filter((l) => new Date(l.created_at) >= today);
    return {
      totalLogs: auditLogs.length, logsLastHour: logsLastHour.length, logsToday: logsToday.length,
      uniqueUsersToday: new Set(logsToday.map((l) => l.user_id)).size,
      questsCompletedToday: logsToday.filter((l) => l.action === "quest_completed").length,
    };
  }, [auditLogs]);

  const seo = useSEO();

   return (
     <PageShell
       margemPropria
       title="Analytics em tempo real"
       subtitle="Monitoramento de atividade do sistema"
       icon={<BarChart3 className="h-6 w-6" />}
       backFallback="/admin"
     >
       <PageWrapper pageName="Analytics em tempo real">
         <SEOHead {...seo} />
         <div className="max-w-7xl mx-auto space-y-6 p-4 md:p-6 lg:p-8 pb-24">
           <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
             <div className="flex items-center gap-3">
               <div>
                 {isLive && <Badge variant="outline" className="bg-success/10 text-success border-success/30 animate-pulse mb-1"><Radio className="w-3 h-3 mr-1" />Ao vivo</Badge>}
               </div>
             </div>
             <div className="flex items-center gap-3">
               <p className="text-xs text-muted-foreground">Atualizado: {format(lastUpdate, "HH:mm:ss")}</p>
               <Button variant="outline" size="sm" onClick={() => { refetch(); setLastUpdate(new Date()); }} className="gap-2"><RefreshCw className="w-4 h-4" />Atualizar</Button>
               <Button variant={isLive ? "default" : "outline"} size="sm" onClick={() => setIsLive(!isLive)} className="gap-2"><Radio className="w-4 h-4" />{isLive ? "Ao Vivo" : "Pausado"}</Button>
             </div>
           </header>

           {erroAuditoria && (
             <ErrorState
               compact
               title="Não foi possível carregar a atividade em tempo real"
               description="Os gráficos e contadores abaixo ficam em zero até a conexão voltar."
               onRetry={() => void refetch()}
             />
           )}

           <AnalyticsStatsCards stats={stats} />
           <AnalyticsChartTabs hourlyData={hourlyData} dailyData={dailyData} categoryColors={categoryColors} categoryLabels={categoryLabels} />

           <FlowFunnelCard />
 
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
             <ActivityByTypeCard activityByType={activityByType} />
             <MostActiveUsersCard users={mostActiveUsers} />
           </div>
         </div>
       </PageWrapper>
     </PageShell>
   );
 }
