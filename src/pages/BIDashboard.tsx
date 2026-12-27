import { useState } from "react";
import { 
  BarChart3, Users, Target, Award, Clock, Zap,
  RefreshCw, Download, Calendar, GraduationCap,
  Trophy, Flame, Activity
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
 import { PageShell } from "@/components/navigation";
import { SEOHead } from "@/components/SEOHead";
import { ErrorState } from "@/components/ui/error-state";
import { useSEO } from "@/hooks/useSEO";
import { useExecutiveMetrics, useMonthlyTrends, useDepartmentMetrics } from "@/hooks/useExecutiveMetrics";
import { useCompletionTrend, useWeeklyEngagement } from "@/hooks/useEngagementReports";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import { TrendData, DepartmentData, WeeklyEngagementData } from "@/types/charts";
import { KPICard, CHART_COLORS } from "@/components/bi/BIChartComponents";
import { BIOverviewTab } from "@/components/bi/BIOverviewTab";
import { BIDepartmentsTab } from "@/components/bi/BIDepartmentsTab";
import { BITrainingTab } from "@/components/bi/BITrainingTab";
import { BIOKRsTab } from "@/components/bi/BIOKRsTab";
import { exportReport } from "@/lib/exportReports";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { formatNumber } from "@/lib/format";

/**
 * O seletor de período filtra a evolução mensal. As granularidades de 7/30/90 dias
 * não existem na fonte (`get_monthly_trends` agrega por mês), então o seletor fala
 * em meses para não prometer um recorte que o dado não tem.
 */
const PERIODOS_TREND = {
  "3m": { meses: 3, label: "últimos 3 meses" },
  "6m": { meses: 6, label: "últimos 6 meses" },
  "12m": { meses: 12, label: "últimos 12 meses" },
} as const;

export default function BIDashboard() {
  const { user } = useAuth();
  const [selectedPeriod, setSelectedPeriod] = useState<keyof typeof PERIODOS_TREND>("6m");
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const { data: metrics, isLoading: loadingMetrics, refetch: refetchMetrics, isError: erroMetrics } = useExecutiveMetrics();
  const { data: trends, isLoading: loadingTrends, refetch: refetchTrends, isError: erroTrends } = useMonthlyTrends();
  const { data: departments, isLoading: loadingDepts, refetch: refetchDepts, isError: erroDepts } = useDepartmentMetrics();
  const { data: completionTrend } = useCompletionTrend(6);
  const { data: weeklyEngagement } = useWeeklyEngagement();

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([refetchMetrics(), refetchTrends(), refetchDepts()]);
    setIsRefreshing(false);
  };

  const handleExport = () => {
    if (trendsData.length === 0 && deptData.length === 0) {
      toast.error("Nenhum indicador carregado para exportar.");
      return;
    }
    exportReport(
      {
        title: "Relatório de Business Intelligence",
        subtitle: `${periodoSelecionado.label} · ${deptData.length} departamentos · ${trendsData.length} meses`,
        generatedAt: new Date(),
        generatedBy: user?.email ?? "Business Intelligence",
        sections: [
          {
            title: "Indicadores principais",
            type: "summary",
            data: [
              { metrica: "Total de usuários", valor: metrics?.totalUsers ?? 0 },
              { metrica: "Taxa DAU", valor: `${metrics?.dau ?? 0}%` },
              { metrica: "Pontualidade", valor: `${metrics?.punctualityRate ?? 0}%` },
              { metrica: "Treinamentos concluídos", valor: `${metrics?.trainingCompletionRate ?? 0}%` },
              { metrica: "XP total distribuído", valor: metrics?.totalXpEarned ?? 0 },
              { metrica: "Missões concluídas", valor: metrics?.totalQuestsCompleted ?? 0 },
              { metrica: "Kudos enviados", valor: metrics?.totalKudos ?? 0 },
              { metrica: "Nível 5+", valor: `${metrics?.level5Plus ?? 0} (${metrics?.level5PlusRate ?? 0}%)` },
            ],
            columns: [
              { key: "metrica", label: "Métrica" },
              { key: "valor", label: "Valor" },
            ],
          },
          { title: "Evolução mensal", type: "table", data: trendsData },
          { title: "Departamentos", type: "table", data: deptData },
          {
            title: "OKRs",
            type: "table",
            data: okrData.map(okr => ({ objetivo: okr.name, atual: okr.atual, meta: okr.meta })),
            columns: [
              { key: "objetivo", label: "Objetivo" },
              { key: "atual", label: "Atual", format: "number" },
              { key: "meta", label: "Meta", format: "number" },
            ],
          },
        ],
      },
      { format: "csv", filename: "business-intelligence", includeTimestamp: true },
    );
    toast.success("Relatório de BI exportado!");
  };

  const isLoading = loadingMetrics || loadingTrends || loadingDepts;

  const periodoSelecionado = PERIODOS_TREND[selectedPeriod];
  const trendsData = (trends || []).slice(-periodoSelecionado.meses).map((t: TrendData) => ({
    month: t.month, usuarios: t.totalUsers, xpTotal: Math.round((t.totalXp || 0) / 1000),
    pontualidade: t.punctualityRate, treinamento: t.trainingRate, adocao: t.adoption
  }));

  const deptData = departments?.map((d: DepartmentData) => ({
    // Nome inteiro: cortar em 12 caracteres mutilava o nome no tooltip,
    // no radar e na exportacao. O aperto do eixo e resolvido no grafico.
    name: d.name || 'N/A', funcionarios: d.employeeCount || 0,
    xpTotal: d.totalXp || 0, nivelMedio: d.avgLevel || 0,
    pontualidade: d.punctualityRate || 0, quests: d.questsCompleted || 0, score: d.score || 0
  })) || [];

  const engagementData = weeklyEngagement?.map((w: WeeklyEngagementData) => ({
    dia: w.day?.substring(0, 3) || 'N/A', atividade: w.quests || 0
  })) || [];

  const okrData = [
    { name: 'Adoção', atual: metrics?.dau || 0, meta: 70, fill: CHART_COLORS[0] },
    { name: 'Pontualidade', atual: metrics?.punctualityRate || 0, meta: 95, fill: CHART_COLORS[1] },
    { name: 'Treinamento', atual: metrics?.trainingCompletionRate || 0, meta: 95, fill: CHART_COLORS[2] },
    { name: 'Nível 5+', atual: metrics?.level5PlusRate || 0, meta: 50, fill: CHART_COLORS[3] },
  ];

  // Radar só com medidas que a fonte entrega: pontualidade e score em 0–100 e as
  // duas médias por colaborador normalizadas pelo maior departamento (visão relativa,
  // por isso o rótulo "relativo" na legenda).
  const porColaborador = deptData.map(d => ({
    ...d,
    questsPorPessoa: d.funcionarios > 0 ? d.quests / d.funcionarios : 0,
    xpPorPessoa: d.funcionarios > 0 ? d.xpTotal / d.funcionarios : 0,
  }));
  const maiorQuestsPorPessoa = Math.max(1, ...porColaborador.map(d => d.questsPorPessoa));
  const maiorXpPorPessoa = Math.max(1, ...porColaborador.map(d => d.xpPorPessoa));
  const radarData = porColaborador.slice(0, 5).map(d => ({
    departamento: d.name,
    pontualidade: Math.min(100, Math.max(0, d.pontualidade)),
    score: Math.min(100, Math.max(0, d.score)),
    questsPorColaborador: Math.round((d.questsPorPessoa / maiorQuestsPorPessoa) * 100),
    xpPorColaborador: Math.round((d.xpPorPessoa / maiorXpPorPessoa) * 100),
  }));

  const seo = useSEO();

  const falhou = erroMetrics || erroTrends || erroDepts;
  const recarregar = () => Promise.all([refetchMetrics(), refetchTrends(), refetchDepts()]);

  if (falhou && !isLoading) {
    return (
      <PageShell title="Business Intelligence">
        <SEOHead {...seo} />
        <div className="bg-background p-4 md:p-6">
          <ErrorState
            compact
            title="Não foi possível carregar os indicadores do Business Intelligence"
            description="Verifique a conexão e tente de novo."
            onRetry={() => void recarregar()}
          />
        </div>
      </PageShell>
    );
  }

  if (isLoading) {
    return (
      <PageShell title="Business Intelligence">
        <div className="bg-background p-4 md:p-6 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{[...Array(8)].map((_, i) => <Skeleton key={i} className="h-32" />)}</div>
          <div className="grid md:grid-cols-2 gap-6"><Skeleton className="h-80" /><Skeleton className="h-80" /></div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title="Business Intelligence">
      <SEOHead {...seo} />
      <div className="bg-background">
        {/* Header */}
        <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border">
          <div className="container mx-auto px-4 py-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center gap-3">
                <Select value={selectedPeriod} onValueChange={(valor) => setSelectedPeriod(valor as keyof typeof PERIODOS_TREND)}>
                  <SelectTrigger className="min-w-0 flex-1 sm:w-48 sm:flex-none"><Calendar className="h-4 w-4 mr-2" /><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3m">Últimos 3 meses</SelectItem>
                    <SelectItem value="6m">Últimos 6 meses</SelectItem>
                    <SelectItem value="12m">Últimos 12 meses</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" size="icon" onClick={handleRefresh} aria-label="Atualizar indicadores" disabled={isRefreshing} className="shrink-0">
                  <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                </Button>
                <Button variant="outline" size="sm" onClick={handleExport} aria-label="Exportar indicadores de BI em CSV" className="shrink-0">
                  <Download className="h-4 w-4 mr-2" />Exportar
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="container mx-auto px-4 py-6 space-y-6">
          {/* KPI Cards */}
          <section>
            <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />Indicadores principais
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <SectionErrorBoundary sectionName="KPI Total usuários"><KPICard title="Total de usuários" value={formatNumber(metrics?.totalUsers || 0)} subtitle="Colaboradores cadastrados" icon={<Users className="h-5 w-5 text-primary" />} /></SectionErrorBoundary>
              <SectionErrorBoundary sectionName="KPI DAU"><KPICard title="Taxa DAU" value={`${metrics?.dau || 0}%`} subtitle="Usuários ativos hoje" icon={<Activity className="h-5 w-5 text-chart-2" />} target={70} current={metrics?.dau || 0} /></SectionErrorBoundary>
              <SectionErrorBoundary sectionName="KPI Pontualidade"><KPICard title="Pontualidade" value={`${metrics?.punctualityRate || 0}%`} subtitle="Check-ins no horário" icon={<Clock className="h-5 w-5 text-chart-3" />} target={95} current={metrics?.punctualityRate || 0} /></SectionErrorBoundary>
              <SectionErrorBoundary sectionName="KPI Treinamento"><KPICard title="Treinamentos" value={`${metrics?.trainingCompletionRate || 0}%`} subtitle="Trilhas concluídas" icon={<GraduationCap className="h-5 w-5 text-chart-4" />} target={95} current={metrics?.trainingCompletionRate || 0} /></SectionErrorBoundary>
            </div>
          </section>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <SectionErrorBoundary sectionName="KPI XP total"><KPICard title="XP total distribuído" value={(metrics?.totalXpEarned || 0).toLocaleString('pt-BR')} subtitle="Pontos de experiência" icon={<Zap className="h-5 w-5 text-warning-strong" />} /></SectionErrorBoundary>
            <SectionErrorBoundary sectionName="KPI Missões"><KPICard title="Missões concluídas" value={formatNumber(metrics?.totalQuestsCompleted || 0)} subtitle="Missões completadas" icon={<Trophy className="h-5 w-5 text-warning-strong" />} /></SectionErrorBoundary>
            <SectionErrorBoundary sectionName="KPI Kudos"><KPICard title="Kudos enviados" value={formatNumber(metrics?.totalKudos || 0)} subtitle="Reconhecimentos" icon={<Award className="h-5 w-5 text-pink-500" />} /></SectionErrorBoundary>
            <SectionErrorBoundary sectionName="KPI Nivel 5+"><KPICard title="Nível 5+" value={`${metrics?.level5Plus || 0}`} subtitle={`${metrics?.level5PlusRate || 0}% do total`} icon={<Flame className="h-5 w-5 text-warning-strong" />} target={50} current={metrics?.level5PlusRate || 0} /></SectionErrorBoundary>
          </div>

          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList className="flex w-full max-w-md gap-1 overflow-x-auto md:grid md:grid-cols-4">
              <TabsTrigger value="overview" className="shrink-0">Visão geral</TabsTrigger>
              <TabsTrigger value="departments" className="shrink-0">Departamentos</TabsTrigger>
              <TabsTrigger value="training" className="shrink-0">Treinamento</TabsTrigger>
              <TabsTrigger value="okrs" className="shrink-0">OKRs</TabsTrigger>
            </TabsList>

            <TabsContent value="overview"><BIOverviewTab trendsData={trendsData} engagementData={engagementData} deptData={deptData} periodoLabel={periodoSelecionado.label.replace("últimos ", "")} /></TabsContent>
            <TabsContent value="departments"><BIDepartmentsTab deptData={deptData} radarData={radarData} /></TabsContent>
            <TabsContent value="training"><BITrainingTab completionTrend={completionTrend} metrics={metrics} /></TabsContent>
            <TabsContent value="okrs"><BIOKRsTab okrData={okrData} /></TabsContent>
          </Tabs>
        </div>
      </div>
    </PageShell>
  );
}
