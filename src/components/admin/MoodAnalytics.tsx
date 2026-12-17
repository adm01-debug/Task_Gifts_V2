import { useState } from "react";
import { motion } from "framer-motion";
import { Heart, TrendingUp, TrendingDown, Users, Calendar, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMoodTracker } from "@/hooks/useMoodTracker";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { LoadingStateCard } from "@/components/ui/loading-state";
import { EmptyState } from "@/components/ui/empty-state";

const moodEmojis = ["😢", "😕", "😐", "🙂", "😄"];
const moodLabels = ["Muito mal", "Mal", "Neutro", "Bem", "Muito bem"];
const moodColors = ["#ef4444", "#f97316", "#eab308", "#84cc16", "#22c55e"];

type PeriodoHumor = "week" | "month" | "quarter";

/** Janela, em dias, que cada opcao do seletor pede as consultas. */
const DIAS_POR_PERIODO: Record<PeriodoHumor, number> = { week: 7, month: 30, quarter: 90 };

export function MoodAnalytics() {
  const [period, setPeriod] = useState<PeriodoHumor>("week");
  const diasDoPeriodo = DIAS_POR_PERIODO[period];
  const { moodHistory: moodsDoPeriodo, isLoading, teamStats } = useMoodTracker({
    diasHistorico: diasDoPeriodo,
    diasEquipe: diasDoPeriodo,
  });

  // Calculate average mood
  const avgMood = moodsDoPeriodo.length > 0
    ? moodsDoPeriodo.reduce((sum, m) => sum + m.mood_score, 0) / moodsDoPeriodo.length
    : 0;

  // Calculate mood distribution
  const moodDistribution = [1, 2, 3, 4, 5].map((score) => ({
    score,
    count: moodsDoPeriodo.filter((m) => m.mood_score === score).length,
    percentage: moodsDoPeriodo.length > 0
      ? (moodsDoPeriodo.filter((m) => m.mood_score === score).length / moodsDoPeriodo.length) * 100
      : 0,
  }));

  // Calculate trend
  const recentMoods = moodsDoPeriodo.slice(0, 3);
  const olderMoods = moodsDoPeriodo.slice(3, 6);
  const recentAvg = recentMoods.length > 0
    ? recentMoods.reduce((sum, m) => sum + m.mood_score, 0) / recentMoods.length
    : 0;
  const olderAvg = olderMoods.length > 0
    ? olderMoods.reduce((sum, m) => sum + m.mood_score, 0) / olderMoods.length
    : 0;
  const trend = recentAvg - olderAvg;

  const avgEntriesPerDay = teamStats.length > 0
    ? teamStats.reduce((sum, s) => sum + s.total_entries, 0) / teamStats.length
    : 0;

  if (isLoading) {
    return <LoadingStateCard message="Carregando análise de humor..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Analytics de humor</h2>
          <p className="text-muted-foreground">Acompanhe o bem-estar da equipe</p>
        </div>
        <Select value={period} onValueChange={(v) => setPeriod(v as PeriodoHumor)}>
          <SelectTrigger className="w-40" aria-label="Período da análise de humor">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="week">Esta semana</SelectItem>
            <SelectItem value="month">Este mês</SelectItem>
            <SelectItem value="quarter">Este trimestre</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card className="border-border/50">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Humor médio</p>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{moodEmojis[Math.round(avgMood) - 1] || "😐"}</span>
                    <span className="text-2xl font-bold">{avgMood.toFixed(1)}</span>
                  </div>
                </div>
                <Heart className="w-8 h-8 text-primary/20" />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
        >
          <Card className="border-border/50">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Tendência</p>
                  <div className="flex items-center gap-2">
                    {trend > 0 ? (
                      <TrendingUp className="w-5 h-5 text-success" />
                    ) : trend < 0 ? (
                      <TrendingDown className="w-5 h-5 text-destructive" />
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                    <span className={`text-xl font-bold ${trend > 0 ? "text-success" : trend < 0 ? "text-destructive" : ""}`}>
                      {trend > 0 ? "+" : ""}{trend.toFixed(1)}
                    </span>
                  </div>
                </div>
                <BarChart3 className="w-8 h-8 text-primary/20" />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="border-border/50">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Registros</p>
                  <p className="text-2xl font-bold">{moodsDoPeriodo.length}</p>
                </div>
                <Calendar className="w-8 h-8 text-primary/20" />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <Card className="border-border/50">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Registros/dia</p>
                  <p className="text-2xl font-bold">{teamStats.length > 0 ? avgEntriesPerDay.toFixed(1) : "—"}</p>
                </div>
                <Users className="w-8 h-8 text-primary/20" />
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Mood Distribution */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Distribuição de humor</CardTitle>
          <CardDescription>Como a equipe está se sentindo</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {moodDistribution.reverse().map((mood, index) => (
              <div key={mood.score} className="flex items-center gap-4">
                <div className="flex items-center gap-2 w-24">
                  <span className="text-xl">{moodEmojis[mood.score - 1]}</span>
                  <span className="text-sm text-muted-foreground">{moodLabels[mood.score - 1]}</span>
                </div>
                <div className="flex-1">
                  <div className="h-6 bg-muted rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${mood.percentage}%` }}
                      transition={{ duration: 0.5, delay: index * 0.1 }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: moodColors[mood.score - 1] }}
                    />
                  </div>
                </div>
                <div className="w-16 text-right">
                  <span className="font-semibold">{mood.count}</span>
                  <span className="text-muted-foreground text-sm ml-1">({mood.percentage.toFixed(0)}%)</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Daily averages */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Média por dia</CardTitle>
          <CardDescription>Média de humor da equipe nos últimos registros</CardDescription>
        </CardHeader>
        <CardContent>
          {teamStats.length === 0 ? (
            <EmptyState icon={Users} title="Sem dados da equipe ainda" compact />
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {teamStats.slice(-6).reverse().map((day, index) => (
                <motion.div
                  key={day.date}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="flex items-center justify-between p-4 rounded-lg bg-muted/50"
                >
                  <div>
                    <p className="font-medium">
                      {format(new Date(day.date), "dd/MM", { locale: ptBR })}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {day.total_entries} registro{day.total_entries === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{moodEmojis[Math.round(day.average_mood) - 1] || "😐"}</span>
                    <span className="text-lg font-bold">{day.average_mood.toFixed(1)}</span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Entries */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Registros recentes</CardTitle>
          <CardDescription>Últimos registros de humor da equipe</CardDescription>
        </CardHeader>
        <CardContent>
          {moodsDoPeriodo.length === 0 ? (
            <EmptyState
              icon={Heart}
              title="Nenhum registro de humor ainda"
              compact
            />
          ) : (
            <div className="space-y-3">
              {moodsDoPeriodo.slice(0, 10).map((mood, index) => (
                <motion.div
                  key={mood.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.03 }}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xl">{moodEmojis[mood.mood_score - 1]}</span>
                    <div>
                      <p className="font-medium">{moodLabels[mood.mood_score - 1]}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(mood.entry_date), "dd/MM/yyyy", { locale: ptBR })}
                      </p>
                    </div>
                  </div>
                  {mood.is_anonymous && (
                    <Badge variant="outline" className="text-xs">Anônimo</Badge>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
