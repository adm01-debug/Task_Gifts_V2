import { GraficoAcessivel } from "@/components/ui/dados-do-grafico";
import { useState } from "react";
import { motion } from "framer-motion";

import { formatNumber } from "@/lib/format";
 import { Users, Target, Clock, Award, AlertTriangle, Download, Calendar, BarChart3, Activity, Building2, CheckCircle2, XCircle } from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, PieChart as RechartsPie, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
 import {
   useCompletionTrend, useDepartmentPerformance, useQuestDifficultyDistribution, useWeeklyEngagement, useTopQuests, useStrugglingAreas, useEngagementMetrics,
 } from "@/hooks/useEngagementReports";
 import { PageShell } from "@/components/navigation";
import { toast } from "sonner";
import { StatCard, ChartCard, EngagementCustomTooltip, StrugglingAreasSection } from "@/components/engagement/EngagementCharts";
import { useAuth } from "@/hooks/useAuth";
import { exportReport, type ReportSection } from "@/lib/exportReports";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";

import { CHART_COLORS } from "@/hooks/useChartColors";
export default function EngagementReports() {
  const { user } = useAuth();
  const [period, setPeriod] = useState("6m");
  const [exportFormat, setExportFormat] = useState<"csv" | "excel" | "pdf">("csv");

  const periodMonths = period === "1m" ? 1 : period === "3m" ? 3 : period === "6m" ? 6 : 12;
  const { data: completionTrend, isLoading: loadingTrend } = useCompletionTrend(periodMonths);
  const { data: departmentPerformance, isLoading: loadingDepts } = useDepartmentPerformance();
  const { data: difficultyDistribution, isLoading: loadingDiff } = useQuestDifficultyDistribution();
  const { data: weeklyEngagement, isLoading: loadingWeekly } = useWeeklyEngagement();
  const { data: topQuests, isLoading: loadingTop } = useTopQuests(5);
  const { data: strugglingAreas, isLoading: loadingStruggle } = useStrugglingAreas();
  const { data: metrics, isLoading: loadingMetrics, isError: erroMetricas, refetch: refetchMetricas } = useEngagementMetrics();
  const { isError: erroTrend, refetch: refetchTrend } = useCompletionTrend(periodMonths);
  const { isError: erroDepts, refetch: refetchDepts } = useDepartmentPerformance();
  const { isError: erroDiff, refetch: refetchDiff } = useQuestDifficultyDistribution();
  const { isError: erroWeekly, refetch: refetchWeekly } = useWeeklyEngagement();
  const { isError: erroTop, refetch: refetchTop } = useTopQuests(5);
  const { isError: erroStruggle, refetch: refetchStruggle } = useStrugglingAreas();

  const handleExport = () => {
    const sections: ReportSection[] = [];
    if (metrics) {
      sections.push({
        title: "Métricas gerais",
        type: "summary",
        data: [
          { metrica: "Horas de treinamento", valor: metrics.totalTrainingHours },
          { metrica: "Taxa de conclusão", valor: `${metrics.avgCompletionRate}%` },
          { metrica: "Certificações emitidas", valor: metrics.totalCertifications },
          { metrica: "Score de engajamento", valor: metrics.engagementScore },
        ],
        columns: [
          { key: "metrica", label: "Métrica" },
          { key: "valor", label: "Valor" },
        ],
      });
    }
    if ((departmentPerformance ?? []).length > 0) {
      sections.push({
        title: "Desempenho por departamento",
        type: "table",
        data: (departmentPerformance ?? []) as unknown as Record<string, unknown>[],
        columns: [
          { key: "name", label: "Departamento" },
          { key: "completion", label: "Conclusão (%)" },
          { key: "avgTime", label: "Tempo médio (h)" },
          { key: "engagement", label: "Engajamento" },
        ],
      });
    }
    if ((topQuests ?? []).length > 0) {
      sections.push({
        title: "Top missões",
        type: "table",
        data: (topQuests ?? []) as unknown as Record<string, unknown>[],
        columns: [
          { key: "name", label: "Missão" },
          { key: "completions", label: "Conclusões" },
          { key: "avgTime", label: "Tempo médio" },
        ],
      });
    }
    if ((strugglingAreas ?? []).length > 0) {
      sections.push({
        title: "Áreas críticas",
        type: "table",
        data: (strugglingAreas ?? []) as unknown as Record<string, unknown>[],
        columns: [
          { key: "name", label: "Área" },
          { key: "dropRate", label: "Taxa de abandono (%)" },
          { key: "avgAttempts", label: "Tentativas médias" },
          { key: "difficulty", label: "Dificuldade" },
        ],
      });
    }
    if ((completionTrend ?? []).length > 0) {
      sections.push({
        title: "Tendência de conclusão",
        type: "table",
        data: (completionTrend ?? []) as unknown as Record<string, unknown>[],
        columns: [
          { key: "month", label: "Mês" },
          { key: "completed", label: "Concluídas" },
          { key: "started", label: "Iniciadas" },
          { key: "abandoned", label: "Abandonadas" },
        ],
      });
    }
    if (sections.length === 0) {
      toast.error("Nenhum dado disponível para exportar.");
      return;
    }
    const periodLabel =
      period === "1m" ? "último mês" : period === "3m" ? "últimos 3 meses" : period === "6m" ? "últimos 6 meses" : "último ano";
    exportReport(
      {
        title: "Relatório de engajamento",
        subtitle: `Período: ${periodLabel}`,
        generatedAt: new Date(),
        generatedBy: user?.email ?? "Sistema",
        sections,
      },
      { format: exportFormat, filename: `relatorio-engajamento-${period}` },
    );
    toast.success("Relatório exportado com sucesso!");
  };

   const relatorioFalhou = erroMetricas || erroTrend || erroDepts || erroDiff || erroWeekly || erroTop || erroStruggle;
   const recarregarRelatorio = () =>
     Promise.all([refetchMetricas(), refetchTrend(), refetchDepts(), refetchDiff(), refetchWeekly(), refetchTop(), refetchStruggle()]);

   return (
     <PageShell title="Relatórios de engajamento" subtitle="Métricas e ROI do treinamento corporativo">
       <div className="bg-background">
         <div className="max-w-7xl mx-auto px-4 py-4">
           <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
             <div className="flex flex-wrap items-center gap-3">
               <Select value={period} onValueChange={setPeriod}>
                 <SelectTrigger className="w-48"><Calendar className="w-4 h-4 mr-2" /><SelectValue /></SelectTrigger>
                 <SelectContent>
                   <SelectItem value="1m">Último mês</SelectItem>
                   <SelectItem value="3m">Últimos 3 meses</SelectItem>
                   <SelectItem value="6m">Últimos 6 meses</SelectItem>
                   <SelectItem value="1y">Último ano</SelectItem>
                 </SelectContent>
               </Select>
               <Select value={exportFormat} onValueChange={(v) => setExportFormat(v as "csv" | "excel" | "pdf")}>
                <SelectTrigger className="w-32" aria-label="Formato do relatório"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="csv">CSV</SelectItem>
                  <SelectItem value="excel">Excel</SelectItem>
                  <SelectItem value="pdf">PDF</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" className="gap-2" onClick={handleExport}><Download className="w-4 h-4" />Exportar</Button>
             </div>
           </div>
         </div>
 
         <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {relatorioFalhou && (
          <ErrorState
            compact
            title="Não foi possível carregar os relatórios de engajamento"
            description="Os números abaixo podem aparecer como zero. Verifique a conexão e tente de novo."
            onRetry={() => void recarregarRelatorio()}
          />
        )}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard icon={Clock} label="Horas de treinamento" value={formatNumber(metrics?.totalTrainingHours) || "0"} subValue="horas investidas" color="#6366f1" delay={0} loading={loadingMetrics} />
          <StatCard icon={Target} label="Taxa de conclusão" value={`${metrics?.avgCompletionRate || 0}%`} subValue="média geral" color="#10b981" delay={0.1} loading={loadingMetrics} />
          <StatCard icon={Award} label="Certificações emitidas" value={metrics?.totalCertifications.toString() || "0"} subValue="no período" color="#f59e0b" delay={0.2} loading={loadingMetrics} />
          <StatCard icon={Activity} label="Score de engajamento" value={`${metrics?.engagementScore || 0}/100`} subValue={metrics?.engagementScore && metrics.engagementScore >= 70 ? "excelente" : "em desenvolvimento"} color="#8b5cf6" delay={0.3} loading={loadingMetrics} />
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-muted/50">
            <TabsTrigger value="overview" className="gap-2"><BarChart3 className="h-4 w-4" />Visão geral</TabsTrigger>
            <TabsTrigger value="departments" className="gap-2"><Users className="h-4 w-4" />Por departamento</TabsTrigger>
            <TabsTrigger value="difficulty" className="gap-2"><AlertTriangle className="h-4 w-4" />Áreas críticas</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6">
              <ChartCard title="Tendência de conclusões" subtitle="Trilhas completadas vs iniciadas" delay={0.1} loading={loadingTrend}>
                <div className="h-72">
                  <GraficoAcessivel titulo="Tendência de conclusões" dados={completionTrend} rotulo="month" series={[{ chave: "started", nome: "Iniciadas" }, { chave: "completed", nome: "Completadas" }]}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart accessibilityLayer data={completionTrend || []}>
                        <defs>
                          <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="95%" stopColor="#10b981" stopOpacity={0} /></linearGradient>
                          <linearGradient id="colorStarted" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} /><stop offset="95%" stopColor="#6366f1" stopOpacity={0} /></linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} /><YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                        <Tooltip content={<EngagementCustomTooltip />} /><Legend />
                        <Area type="monotone" dataKey="started" name="Iniciadas" stroke={CHART_COLORS[0]} fillOpacity={1} fill="url(#colorStarted)" />
                        <Area type="monotone" dataKey="completed" name="Completadas" stroke={CHART_COLORS[2]} fillOpacity={1} fill="url(#colorCompleted)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </GraficoAcessivel>
                </div>
              </ChartCard>

              <ChartCard title="Engajamento semanal" subtitle="Distribuição por dia da semana" delay={0.2} loading={loadingWeekly}>
                <div className="h-72">
                  <GraficoAcessivel titulo="Engajamento semanal" dados={weeklyEngagement} rotulo="day" series={[{ chave: "hours", nome: "Horas" }, { chave: "quests", nome: "Missões" }]}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart accessibilityLayer data={weeklyEngagement || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={12} /><YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                        <Tooltip content={<EngagementCustomTooltip />} /><Legend />
                        <Bar dataKey="hours" name="Horas" fill={CHART_COLORS[3]} radius={[4, 4, 0, 0]} /><Bar dataKey="quests" name="Missões" fill={CHART_COLORS[4]} radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </GraficoAcessivel>
                </div>
              </ChartCard>
            </div>

            <ChartCard title="Missões mais populares" subtitle="Ranking por conclusões" delay={0.3} loading={loadingTop}>
              <div className="space-y-3">
                {(topQuests || []).length === 0 ? (
                  <EmptyState
                    compact
                    title="Nenhuma missão completada ainda"
                    description="O ranking aparece após as primeiras conclusões."
                  />
                ) : topQuests?.map((quest, index) => (
                  <motion.div key={quest.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + index * 0.05 }} className="flex items-center gap-4 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-sm">{index + 1}</div>
                    <div className="flex-1 min-w-0"><p className="font-medium text-foreground truncate">{quest.name}</p><p className="text-sm text-muted-foreground">Tempo médio: {quest.avgTime}</p></div>
                    <div className="text-right"><p className="font-semibold text-foreground">{quest.completions}</p><p className="text-xs text-muted-foreground">conclusões</p></div>
                    {quest.rating != null && (<Badge variant="outline" className="bg-warning/10 text-warning-strong border-warning/40">★ {formatNumber(quest.rating, 1)}</Badge>)}
                  </motion.div>
                ))}
              </div>
            </ChartCard>
          </TabsContent>

          <TabsContent value="departments" className="space-y-6">
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <ChartCard title="Performance por departamento" subtitle="Taxa de conclusão comparativa" delay={0.1} loading={loadingDepts}>
                  <div className="h-80">
                    {(departmentPerformance || []).length === 0 ? (
                      <EmptyState
                        compact
                        icon={Building2}
                        title="Sem dados por departamento"
                        description="Os gráficos aparecem quando houver colaboradores com departamento e atividade registrada."
                      />
                    ) : (
                      <>
                      <GraficoAcessivel titulo="Performance por departamento" dados={departmentPerformance} rotulo="name" series={[{ chave: "completion", nome: "Conclusão %" }, { chave: "engagement", nome: "Engajamento" }]}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart accessibilityLayer data={departmentPerformance || []} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} /><YAxis dataKey="name" type="category" stroke="hsl(var(--muted-foreground))" fontSize={12} width={80} />
                            <Tooltip content={<EngagementCustomTooltip />} /><Legend />
                            <Bar dataKey="completion" name="Conclusão %" fill={CHART_COLORS[2]} radius={[0, 4, 4, 0]} /><Bar dataKey="engagement" name="Engajamento" fill={CHART_COLORS[0]} radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </GraficoAcessivel>
                      </>
                    )}
                  </div>
                </ChartCard>
              </div>

              <ChartCard title="Distribuição por dificuldade" delay={0.2} loading={loadingDiff}>
                <div className="h-80">
                  {(difficultyDistribution || []).every(d => d.value === 0) ? (
                    <EmptyState
                      compact className="h-full"
                      title="Nenhuma missão ativa"
                      description="Ative missões para ver a distribuição por dificuldade."
                    />
                  ) : (
                    <>
                    <GraficoAcessivel titulo="Distribuição por dificuldade" dados={difficultyDistribution} rotulo="name" series={[{ chave: "value", nome: "Missões" }]}>
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsPie>
                          <Pie data={difficultyDistribution || []} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={4} dataKey="value" label={({ name, value }) => value > 0 ? `${name}: ${value}%` : ""}>
                            {(difficultyDistribution || []).map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                          </Pie>
                          <Tooltip content={<EngagementCustomTooltip />} />
                        </RechartsPie>
                      </ResponsiveContainer>
                    </GraficoAcessivel>
                    </>
                  )}
                </div>
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(departmentPerformance || []).map((dept, index) => (
                <motion.div key={dept.name} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + index * 0.05 }}>
                  <Card className="p-5 bg-card/50 backdrop-blur-sm border-border/50">
                    <div className="flex items-center justify-between mb-4"><h4 className="font-semibold text-foreground">{dept.name}</h4><Badge variant={dept.completion >= 80 ? "success" : dept.completion >= 60 ? "warning" : "danger"} icon={dept.completion >= 80 ? CheckCircle2 : dept.completion >= 60 ? AlertTriangle : XCircle}>{dept.completion}%</Badge></div>
                    <div className="space-y-3">
                      <div><div className="flex justify-between text-sm mb-1"><span className="text-muted-foreground">Conclusão</span><span className="font-medium">{dept.completion}%</span></div><Progress
            aria-label="Conclusão das ações do setor" value={dept.completion} className="h-1.5" /></div>
                      <div><div className="flex justify-between text-sm mb-1"><span className="text-muted-foreground">Engajamento</span><span className="font-medium">{dept.engagement}%</span></div><Progress
            aria-label="Progresso: Conclusão" value={dept.engagement} className="h-1.5" /></div>
                      <div className="pt-2 border-t border-border flex justify-between text-sm"><span className="text-muted-foreground">Tempo médio</span><span className="font-medium">{dept.avgTime > 0 ? `${dept.avgTime}h` : "—"}</span></div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="difficulty" className="space-y-6">
            <StrugglingAreasSection strugglingAreas={strugglingAreas} loading={loadingStruggle} />
          </TabsContent>
        </Tabs>
         </div>
       </div>
     </PageShell>
   );
}
