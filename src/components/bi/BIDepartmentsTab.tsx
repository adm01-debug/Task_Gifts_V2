import { GraficoAcessivel } from "@/components/ui/dados-do-grafico";
import { motion } from "framer-motion";
import { Building2, Target } from "lucide-react";
import { PieChart as PieChartIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  PieChart as RechartsPieChart,
  Pie,
} from "recharts";
import { CustomTooltip } from "./BIChartComponents";
import { CHART_COLORS } from "@/hooks/useChartColors";
interface BIDepartmentsTabProps {
  deptData: Array<{
    name: string;
    funcionarios: number;
    xpTotal: number;
    nivelMedio: number;
    pontualidade: number;
    quests: number;
    score: number;
  }>;
  radarData: Array<Record<string, unknown>>;
}

export function BIDepartmentsTab({ deptData, radarData }: BIDepartmentsTabProps) {
  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-6">
        <SectionErrorBoundary sectionName="Comparativo Departamentos">
          <Card className="card-base">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Comparativo de departamentos
              </CardTitle>
              <CardDescription>Métricas por área</CardDescription>
            </CardHeader>
            <CardContent>
              <GraficoAcessivel titulo="Comparativo de departamentos" dados={deptData} rotulo="name" series={[{ chave: "funcionarios", nome: "Funcionários" }, { chave: "quests", nome: "Missões" }, { chave: "nivelMedio", nome: "Nível médio" }]}>
                <ResponsiveContainer width="100%" height={350}>
                  <BarChart accessibilityLayer data={deptData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" angle={-45} textAnchor="end" height={80} />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <Bar dataKey="funcionarios" name="Funcionários" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="quests" name="Missões" fill={CHART_COLORS[1]} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="nivelMedio" name="Nível médio" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </GraficoAcessivel>
            </CardContent>
          </Card>
        </SectionErrorBoundary>

        <SectionErrorBoundary sectionName="Score Departamentos">
          <Card className="card-base">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PieChartIcon className="h-5 w-5 text-chart-2" />
                Score por departamento
              </CardTitle>
              <CardDescription>Pontuação geral por área</CardDescription>
            </CardHeader>
            <CardContent>
              <GraficoAcessivel titulo="Score por departamento" dados={deptData} rotulo="name" series={[{ chave: "score", nome: "Score" }]}>
                <ResponsiveContainer width="100%" height={350}>
                  <RechartsPieChart>
                    <Pie
                      data={deptData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                      outerRadius={120}
                      fill={CHART_COLORS[0]}
                      dataKey="score"
                    >
                      {deptData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </RechartsPieChart>
                </ResponsiveContainer>
              </GraficoAcessivel>
            </CardContent>
          </Card>
        </SectionErrorBoundary>
      </div>

      <SectionErrorBoundary sectionName="Radar Competências">
        <Card className="card-base">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-chart-3" />
              Radar de competências
            </CardTitle>
            <CardDescription>Pontualidade e score em escala 0–100; médias por colaborador normalizadas pelo maior departamento</CardDescription>
          </CardHeader>
          <CardContent>
            <GraficoAcessivel titulo="Radar de competências" dados={radarData} rotulo="departamento" series={[{ chave: "pontualidade", nome: "Pontualidade (%)" }, { chave: "score", nome: "Score" }, { chave: "questsPorColaborador", nome: "Missões/colaborador (relativo)" }, { chave: "xpPorColaborador", nome: "XP/colaborador (relativo)" }]}>
              <ResponsiveContainer width="100%" height={400}>
                <RadarChart accessibilityLayer data={radarData}>
                  <PolarGrid stroke="hsl(var(--border))" />
                  <PolarAngleAxis dataKey="departamento" stroke="hsl(var(--muted-foreground))" />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="hsl(var(--muted-foreground))" />
                  <Radar name="Pontualidade (%)" dataKey="pontualidade" stroke={CHART_COLORS[0]} fill={CHART_COLORS[0]} fillOpacity={0.3} />
                  <Radar name="Score" dataKey="score" stroke={CHART_COLORS[1]} fill={CHART_COLORS[1]} fillOpacity={0.3} />
                  <Radar name="Missões/colaborador (relativo)" dataKey="questsPorColaborador" stroke={CHART_COLORS[2]} fill={CHART_COLORS[2]} fillOpacity={0.3} />
                  <Radar name="XP/colaborador (relativo)" dataKey="xpPorColaborador" stroke={CHART_COLORS[3]} fill={CHART_COLORS[3]} fillOpacity={0.3} />
                  <Legend />
                  <Tooltip content={<CustomTooltip />} />
                </RadarChart>
              </ResponsiveContainer>
            </GraficoAcessivel>
          </CardContent>
        </Card>
      </SectionErrorBoundary>

      {/* Department Table */}
      <SectionErrorBoundary sectionName="Tabela Departamentos">
        <Card className="card-base">
          <CardHeader>
            <CardTitle>Ranking de departamentos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left p-3 font-medium text-muted-foreground">Posição</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Departamento</th>
                    <th className="text-right p-3 font-medium text-muted-foreground">Funcionários</th>
                    <th className="text-right p-3 font-medium text-muted-foreground">XP total</th>
                    <th className="text-right p-3 font-medium text-muted-foreground">Nível médio</th>
                    <th className="text-right p-3 font-medium text-muted-foreground">Pontualidade</th>
                    <th className="text-right p-3 font-medium text-muted-foreground">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {[...deptData].sort((a, b) => b.score - a.score).map((dept, index) => (
                    <motion.tr 
                      key={dept.name}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="border-b border-border/50 hover:bg-muted/50 transition-colors"
                    >
                      <td className="p-3"><Badge variant={index < 3 ? "default" : "secondary"}>#{index + 1}</Badge></td>
                      <td className="p-3 font-medium">{dept.name}</td>
                      <td className="p-3 text-right">{dept.funcionarios}</td>
                      <td className="p-3 text-right">{dept.xpTotal.toLocaleString('pt-BR')}</td>
                      <td className="p-3 text-right">{dept.nivelMedio.toFixed(1)}</td>
                      <td className="p-3 text-right">
                        <span className={dept.pontualidade >= 90 ? 'text-success' : dept.pontualidade >= 70 ? 'text-warning-strong' : 'text-destructive'}>
                          {dept.pontualidade}%
                        </span>
                      </td>
                      <td className="p-3 text-right font-bold">{dept.score}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </SectionErrorBoundary>
    </div>
  );
}
