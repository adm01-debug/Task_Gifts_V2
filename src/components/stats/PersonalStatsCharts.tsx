import { GraficoAcessivel } from "@/components/ui/dados-do-grafico";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer, ChartTooltip, ChartTooltipContent,
} from "@/components/ui/chart";
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, LineChart, Line,
} from "recharts";
import { Trophy, Target, Calendar, Award } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { EmptyState } from "@/components/ui/empty-state";

interface RarityDataItem {
  name: string;
  value: number;
  color: string;
}

interface DifficultyDataItem {
  name: string;
  value: number;
  color: string;
}

interface AchievementHistoryItem {
  month: string;
  displayMonth: string;
  count: number;
}

interface QuestStatsData {
  total: number;
  completed: number;
  inProgress: number;
  totalXpFromQuests: number;
}

interface PersonalStatsChartsProps {
  rarityData: RarityDataItem[];
  difficultyData: DifficultyDataItem[];
  achievementHistory: AchievementHistoryItem[] | undefined;
  questStats: QuestStatsData | null | undefined;
}

export function PersonalStatsCharts({ rarityData, difficultyData, achievementHistory, questStats }: PersonalStatsChartsProps) {
  return (
    <>
      <div className="grid md:grid-cols-2 gap-6">
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 }}>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Trophy className="h-5 w-5 text-purple-500" />Conquistas por raridade</CardTitle></CardHeader>
            <CardContent>
              {rarityData.length > 0 ? (
                <div className="h-64">
                  <GraficoAcessivel titulo="Conquistas por raridade" dados={rarityData} rotulo="name" series={[{ chave: "value", nome: "Conquistas" }]}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart accessibilityLayer>
                        <Pie data={rarityData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={5} dataKey="value">
                          {rarityData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                        </Pie>
                        <ChartTooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </GraficoAcessivel>
                  <div className="flex flex-wrap justify-center gap-4 mt-2">
                    {rarityData.map((entry) => (
                      <div key={entry.name} className="flex items-center gap-2 text-sm">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.color }} />
                        <span>{entry.name}: {entry.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyState
                  compact
                  className="h-64"
                  icon={Trophy}
                  title="Nenhuma conquista desbloqueada ainda"
                  description="Veja o que falta para desbloquear a primeira."
                  action={{ label: "Ver conquistas", to: "/conquistas" }}
                />
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 }}>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Target className="h-5 w-5 text-success" />Missões por dificuldade</CardTitle></CardHeader>
            <CardContent>
              {difficultyData.some((d) => d.value > 0) ? (
                <div className="h-64">
                  <GraficoAcessivel titulo="Missões por dificuldade" dados={difficultyData} rotulo="name" series={[{ chave: "value", nome: "Missões" }]}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart accessibilityLayer data={difficultyData} layout="vertical">
                        <XAxis type="number" />
                        <YAxis dataKey="name" type="category" width={60} />
                        <ChartTooltip />
                        <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                          {difficultyData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </GraficoAcessivel>
                </div>
              ) : (
                <EmptyState
                  compact
                  className="h-64"
                  icon={Target}
                  title="Nenhuma missão completada ainda"
                  description="As missões atribuídas a você ficam em Minhas missões."
                  action={{ label: "Ver minhas missões", to: "/minhas-missoes" }}
                />
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="md:col-span-2">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Calendar className="h-5 w-5 text-blue-500" />Conquistas ao longo do tempo</CardTitle></CardHeader>
            <CardContent>
              {achievementHistory && achievementHistory.length > 0 ? (
                <>
                <GraficoAcessivel titulo="Conquistas ao longo do tempo" dados={achievementHistory} rotulo="displayMonth" series={[{ chave: "count", nome: "Conquistas" }]}>
                  <ChartContainer config={{ count: { label: "Conquistas", color: "hsl(var(--primary))" } }} className="aspect-auto h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart accessibilityLayer data={achievementHistory}>
                        <XAxis dataKey="displayMonth" />
                        <YAxis allowDecimals={false} />
                        <ChartTooltip content={<ChartTooltipContent labelFormatter={(value) => `Mês: ${value}`} />} />
                        <Line type="monotone" dataKey="count" stroke="hsl(var(--primary))" strokeWidth={3} dot={{ fill: "hsl(var(--primary))", strokeWidth: 2 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                </GraficoAcessivel>
                </>
              ) : (
                <EmptyState
                  compact
                  className="h-64"
                  icon={Trophy}
                  title="Nenhuma conquista desbloqueada ainda"
                  description="Veja o que falta para desbloquear a primeira."
                  action={{ label: "Ver conquistas", to: "/conquistas" }}
                />
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {questStats && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Award className="h-5 w-5 text-warning-strong" />Resumo de missões</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center p-4 rounded-lg bg-muted/50"><div className="text-3xl font-bold text-primary">{questStats.total}</div><div className="text-sm text-muted-foreground">Total atribuídas</div></div>
                <div className="text-center p-4 rounded-lg bg-success/10"><div className="text-3xl font-bold text-success">{questStats.completed}</div><div className="text-sm text-muted-foreground">Completadas</div></div>
                <div className="text-center p-4 rounded-lg bg-warning/10"><div className="text-3xl font-bold text-warning-strong">{questStats.inProgress}</div><div className="text-sm text-muted-foreground">Em progresso</div></div>
                <div className="text-center p-4 rounded-lg bg-purple-500/10"><div className="text-3xl font-bold text-purple-500">{formatNumber(questStats.totalXpFromQuests)}</div><div className="text-sm text-muted-foreground">XP de missões</div></div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </>
  );
}
