import { GraficoAcessivel } from "@/components/ui/dados-do-grafico";
import { motion } from "framer-motion";
import { TrendingUp, Calendar, Target, Award, Flame, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts";
import { EmptyState } from "@/components/ui/empty-state";

import { CHART_COLORS } from "@/hooks/useChartColors";
const tooltipStyle = {
  backgroundColor: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '8px',
};

const tickFill = 'hsl(var(--muted-foreground))';

interface MetricsChartsProps {
  userGrowthData: { month: string; novos: number; total: number }[];
  dailyActivityData: { day: string; checkins: number; pontuais: number }[];
  departmentDistribution: { name: string; value: number; color: string }[];
  levelDistribution: { name: string; value: number; color: string }[];
  quizActivityData: { day: string; partidas: number; mediaScore: number }[];
}

export function MetricsCharts({
  userGrowthData,
  dailyActivityData,
  departmentDistribution,
  levelDistribution,
  quizActivityData,
}: MetricsChartsProps) {
  return (
    <>
      <div className="grid md:grid-cols-2 gap-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="w-4 h-4 text-primary" />Crescimento de usuários
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <GraficoAcessivel titulo="Crescimento de usuários" dados={userGrowthData} rotulo="month" series={[{ chave: "total", nome: "Total acumulado" }, { chave: "novos", nome: "Novos" }]}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart accessibilityLayer data={userGrowthData}>
                      <defs>
                        <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
                      <XAxis dataKey="month" className="text-xs" tick={{ fill: tickFill }} />
                      <YAxis className="text-xs" tick={{ fill: tickFill }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend />
                      <Area type="monotone" dataKey="total" name="Total Acumulado" stroke={CHART_COLORS[0]} fill="url(#colorTotal)" strokeWidth={2} />
                      <Bar dataKey="novos" name="Novos" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]} />
                    </AreaChart>
                  </ResponsiveContainer>
                </GraficoAcessivel>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <Card className="border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="w-4 h-4 text-primary" />Atividade Diária (14 dias)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <GraficoAcessivel titulo="Atividade diária (14 dias)" dados={dailyActivityData} rotulo="day" series={[{ chave: "checkins", nome: "Check-ins" }, { chave: "pontuais", nome: "Pontuais" }]}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart accessibilityLayer data={dailyActivityData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
                      <XAxis dataKey="day" className="text-xs" tick={{ fill: tickFill }} />
                      <YAxis className="text-xs" tick={{ fill: tickFill }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend />
                      <Bar dataKey="checkins" name="Check-ins" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="pontuais" name="Pontuais" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </GraficoAcessivel>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Target className="w-4 h-4 text-primary" />Distribuição por departamento
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                {departmentDistribution.length > 0 ? (
                  <>
                  <GraficoAcessivel titulo="Distribuição por departamento" dados={departmentDistribution} rotulo="name" series={[{ chave: "value", nome: "Total" }]}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart accessibilityLayer>
                        <Pie data={departmentDistribution} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="value">
                          {departmentDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} membros`, '']} />
                        <Legend layout="vertical" align="right" verticalAlign="middle" formatter={(value) => <span className="text-xs">{value}</span>} />
                      </PieChart>
                    </ResponsiveContainer>
                  </GraficoAcessivel>
                  </>
                ) : (
                  <EmptyState compact icon={BarChart3} title="Ainda sem dados nesse período" description="O gráfico aparece quando houver respostas no período selecionado." />
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
          <Card className="border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Award className="w-4 h-4 text-primary" />Distribuição por nível
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <GraficoAcessivel titulo="Distribuição por nível" dados={levelDistribution} rotulo="name" series={[{ chave: "value", nome: "Total" }]}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart accessibilityLayer data={levelDistribution} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
                      <XAxis type="number" className="text-xs" tick={{ fill: tickFill }} />
                      <YAxis type="category" dataKey="name" className="text-xs" tick={{ fill: tickFill }} width={50} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} usuários`, '']} />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                        {levelDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </GraficoAcessivel>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card className="border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Flame className="w-4 h-4 text-primary" />Atividade de quiz
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <GraficoAcessivel titulo="Atividade de quiz" dados={quizActivityData} rotulo="day" series={[{ chave: "partidas", nome: "Partidas" }, { chave: "mediaScore", nome: "Score médio" }]}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart accessibilityLayer data={quizActivityData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
                      <XAxis dataKey="day" className="text-xs" tick={{ fill: tickFill }} />
                      <YAxis className="text-xs" tick={{ fill: tickFill }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend />
                      <Line type="monotone" dataKey="partidas" name="Partidas" stroke={CHART_COLORS[0]} strokeWidth={2} dot={{ fill: CHART_COLORS[0] }} />
                      <Line type="monotone" dataKey="mediaScore" name="Score Médio" stroke={CHART_COLORS[1]} strokeWidth={2} dot={{ fill: CHART_COLORS[1] }} />
                    </LineChart>
                  </ResponsiveContainer>
                </GraficoAcessivel>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </>
  );
}
