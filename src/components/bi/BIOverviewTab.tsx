import { GraficoAcessivel } from "@/components/ui/dados-do-grafico";
import {
  TrendingUp,
  Activity,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
  Line,
} from "recharts";
import { CustomTooltip, CHART_COLORS } from "./BIChartComponents";

interface BIOverviewTabProps {
  trendsData: Array<Record<string, unknown>>;
  engagementData: Array<Record<string, unknown>>;
  deptData: Array<Record<string, unknown>>;
  periodoLabel?: string;
}

export function BIOverviewTab({ trendsData, engagementData, deptData, periodoLabel = "6 meses" }: BIOverviewTabProps) {
  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-6">
        <SectionErrorBoundary sectionName="Gráfico Evolução">
          <Card className="card-base">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" />
                Evolução mensal
              </CardTitle>
              <CardDescription>Tendência dos últimos {periodoLabel}</CardDescription>
            </CardHeader>
            <CardContent>
              <GraficoAcessivel titulo="Evolução mensal" dados={trendsData} rotulo="month" series={[{ chave: "usuarios", nome: "Usuários" }, { chave: "pontualidade", nome: "Pontualidade %" }, { chave: "adocao", nome: "Adoção %" }]}>
                <ResponsiveContainer width="100%" height={300}>
                  <ComposedChart accessibilityLayer data={trendsData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" />
                    <YAxis yAxisId="left" stroke="hsl(var(--muted-foreground))" />
                    <YAxis yAxisId="right" orientation="right" stroke="hsl(var(--muted-foreground))" />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <Bar yAxisId="left" dataKey="usuarios" name="Usuários" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                    <Line yAxisId="right" type="monotone" dataKey="pontualidade" name="Pontualidade %" stroke={CHART_COLORS[1]} strokeWidth={2} dot={{ fill: CHART_COLORS[1] }} />
                    <Line yAxisId="right" type="monotone" dataKey="adocao" name="Adoção %" stroke={CHART_COLORS[2]} strokeWidth={2} dot={{ fill: CHART_COLORS[2] }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </GraficoAcessivel>
            </CardContent>
          </Card>
        </SectionErrorBoundary>

        <SectionErrorBoundary sectionName="Engajamento semanal">
          <Card className="card-base">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-chart-2" />
                Engajamento por dia
              </CardTitle>
              <CardDescription>Atividade ao longo da semana</CardDescription>
            </CardHeader>
            <CardContent>
              <GraficoAcessivel titulo="Engajamento por dia" dados={engagementData} rotulo="dia" series={[{ chave: "atividade", nome: "Atividades" }]}>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart accessibilityLayer data={engagementData}>
                    <defs>
                      <linearGradient id="colorActivity" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={CHART_COLORS[0]} stopOpacity={0.4}/>
                        <stop offset="95%" stopColor={CHART_COLORS[0]} stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="dia" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="atividade" name="Atividades" stroke={CHART_COLORS[0]} fillOpacity={1} fill="url(#colorActivity)" />
                  </AreaChart>
                </ResponsiveContainer>
              </GraficoAcessivel>
            </CardContent>
          </Card>
        </SectionErrorBoundary>
      </div>

      <SectionErrorBoundary sectionName="Distribuição XP">
        <Card className="card-base">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-warning-strong" />
              XP por departamento
            </CardTitle>
            <CardDescription>Distribuição de pontos de experiência</CardDescription>
          </CardHeader>
          <CardContent>
            <GraficoAcessivel titulo="XP por departamento" dados={deptData} rotulo="name" series={[{ chave: "xpTotal", nome: "XP (milhares)" }]}>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart accessibilityLayer data={deptData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" />
                  {/* Eixo de categorias: 150 px para nomes de departamento inteiros e
                      font de 11 px; o nome completo tambem fica no tooltip. */}
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={150}
                    tick={{ fontSize: 11 }}
                    stroke="hsl(var(--muted-foreground))"
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="xpTotal" name="XP (milhares)" fill={CHART_COLORS[0]} radius={[0, 4, 4, 0]}>
                    {deptData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </GraficoAcessivel>
          </CardContent>
        </Card>
      </SectionErrorBoundary>
    </div>
  );
}
