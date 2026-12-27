import { useState } from "react";
import { motion } from "framer-motion";
import { Target, Plus, TrendingUp, Calendar, CheckCircle2, Clock, AlertCircle, Layers } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Goal, KeyResult } from "@/types/goals";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/format";
import { ConfirmDialog } from "@/components/ConfirmDialog";

interface GoalCardProps {
  goal: Goal;
  selectedGoal: string | null;
  setSelectedGoal: (id: string | null) => void;
  newKeyResult: { title: string; target_value: number; metric_type: "percentage" | "number" | "currency" | "boolean"; unit: string };
  setNewKeyResult: (v: { title: string; target_value: number; metric_type: "percentage" | "number" | "currency" | "boolean"; unit: string }) => void;
  onAddKeyResult: (goalId: string) => void;
  onUpdateGoal: (params: { goalId: string; updates: Partial<Goal> }) => void;
  onDeleteGoal: (id: string) => void;
}

const getStatusConfig = (status: string) => {
  switch (status) {
    case "completed": 
      return { 
        icon: <CheckCircle2 className="h-4 w-4 text-success" />, 
        color: "text-success", 
        bgColor: "bg-success/10", 
        label: "Concluída" 
      };
    case "at_risk": 
      return { 
        icon: <AlertCircle className="h-4 w-4 text-destructive" />, 
        color: "text-destructive", 
        bgColor: "bg-destructive/10", 
        label: "Em risco" 
      };
    default: 
      return { 
        icon: <Clock className="h-4 w-4 text-warning-strong" />, 
        color: "text-warning-strong", 
        bgColor: "bg-warning/10", 
        label: "Em execução" 
      };
  }
};

const getPriorityConfig = (priority: string) => {
  switch (priority) {
    case "high": 
      return { 
        label: "Prioridade alta", 
        variant: "destructive" as const,
        glow: "shadow-[0_0_15px_rgba(239,68,68,0.2)]"
      };
    case "medium": 
      return { 
        label: "Prioridade média", 
        variant: "default" as const,
        glow: "shadow-[0_0_15px_rgba(59,130,246,0.2)]"
      };
    default: 
      return { 
        label: "Prioridade baixa", 
        variant: "secondary" as const,
        glow: ""
      };
  }
};

export function GoalCard({ goal, selectedGoal, setSelectedGoal, newKeyResult, setNewKeyResult, onAddKeyResult, onUpdateGoal, onDeleteGoal }: GoalCardProps) {
  const [confirmarCancelamento, setConfirmarCancelamento] = useState(false);
  const status = getStatusConfig(goal.status);
  const priority = getPriorityConfig(goal.priority);
  const isCompleted = goal.status === "completed";

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20, scale: 0.95 }} 
      animate={{ opacity: 1, y: 0, scale: 1 }} 
      whileHover={{ y: -8 }}
      className="group"
    >
      <Card className={cn(
        "relative h-full overflow-hidden border border-border/60 bg-card transition-all duration-500",
        isCompleted ? "glow-success ring-1 ring-success/20" : "shadow-lg ring-1 ring-border/60",
        priority.glow
      )}>
        {/* Animated Scanline Effect */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-10">
          <motion.div 
            animate={{ y: ["0%", "200%"] }}
            transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
            className="w-full h-1/2 bg-gradient-to-b from-transparent via-foreground/5 to-transparent"
          />
        </div>

        {/* Background Decorative Element */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />

        <CardHeader className="pb-4 relative z-10">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className={cn("p-1.5 rounded-lg", status.bgColor)}>
                  {status.icon}
                </div>
                <span className={cn("text-caption font-semibold", status.color)}>
                  {status.label}
                </span>
                <Badge variant={priority.variant} className="ml-auto shrink-0 whitespace-nowrap rounded-sm px-2 py-0.5 text-caption font-semibold">
                  {priority.label}
                </Badge>
              </div>
              <CardTitle title={goal.title} className="text-bloco text-foreground group-hover:text-primary transition-colors line-clamp-2 break-words">
                {goal.title}
              </CardTitle>
            </div>
          </div>
          {goal.description && (
            <p className="text-caption text-muted-foreground leading-relaxed mt-2 line-clamp-2">
              {goal.description}
            </p>
          )}
        </CardHeader>

        <CardContent className="space-y-6 relative z-10">
          {/* Tactical Progress Bar */}
          <div className="space-y-3">
            <div className="flex justify-between items-end">
              <span className="text-caption font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Layers className="w-3 h-3" /> Equipe
              </span>
              <span className="text-lg font-semibold text-foreground">{goal.progress_percent}%</span>
            </div>
            <div className="relative h-2 w-full bg-muted/50 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${goal.progress_percent}%` }}
                transition={{ duration: 1, ease: "circOut" }}
                className={cn(
                  "absolute inset-y-0 left-0 rounded-full",
                  isCompleted ? "bg-success shadow-[0_0_10px_rgba(16,185,129,0.5)]" : "bg-primary"
                )}
              />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-foreground/10 to-transparent animate-shimmer" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {goal.due_date && (
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-muted/20 border border-border/50">
                <Calendar className="h-4 w-4 text-primary" />
                <div className="flex flex-col">
                  <span className="text-caption font-semibold text-muted-foreground uppercase tracking-wider">Prazo</span>
                  <span className="text-caption font-bold text-foreground uppercase">{format(new Date(goal.due_date), "dd MMM yyyy", { locale: ptBR })}</span>
                </div>
              </div>
            )}
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-muted/20 border border-border/50">
              <TrendingUp className="h-4 w-4 text-warning-strong" />
              <div className="flex min-w-0 flex-col">
                <span className="text-caption font-semibold text-muted-foreground uppercase tracking-wider">Incentivos</span>
                <span className="flex flex-wrap items-center gap-x-1 text-caption font-bold text-foreground uppercase">
                  +{formatNumber(goal.xp_reward)} <span className="text-primary">XP</span>
                  <span aria-hidden="true">|</span>
                  +{formatNumber(goal.coin_reward)} <span className="text-warning-strong">moedas</span>
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-border/50 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-caption font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <Target className="w-3 h-3" /> Resultados-chave
              </h4>
              <Dialog open={selectedGoal === goal.id} onOpenChange={(open) => setSelectedGoal(open ? goal.id : null)}>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-7 text-caption font-semibold uppercase tracking-wider hover:bg-muted/50 text-primary">
                    <Plus className="h-3 w-3 mr-1" /> Adicionar resultado
                  </Button>
                </DialogTrigger>
                <DialogContent aria-describedby={undefined} className="bg-card border-border/60 rounded-2xl">
                  <DialogHeader>
                    <DialogTitle className="text-lg font-semibold text-foreground">Novo resultado</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 pt-4">
                    <div className="space-y-2">
                      <Label htmlFor="goal-card-1" className="text-caption font-semibold uppercase tracking-wider text-muted-foreground">Objetivo mensurável</Label>
                      <Input id="goal-card-1" 
                        value={newKeyResult.title} 
                        onChange={(e) => setNewKeyResult({ ...newKeyResult, title: e.target.value } as typeof newKeyResult)} 
                        placeholder="Ex: Aumentar eficiência em 20%" 
                        className="bg-muted/50 border-border rounded-xl"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="goal-card-2" className="text-caption font-semibold uppercase tracking-wider text-muted-foreground">Meta</Label>
                        <Input id="goal-card-2" 
                          type="number" 
                          value={newKeyResult.target_value} 
                          onChange={(e) => setNewKeyResult({ ...newKeyResult, target_value: Number(e.target.value) } as typeof newKeyResult)} 
                          className="bg-muted/50 border-border rounded-xl"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="goal-card-3" className="text-caption font-semibold uppercase tracking-wider text-muted-foreground">Unidade</Label>
                        <Input id="goal-card-3" 
                          value={newKeyResult.unit} 
                          onChange={(e) => setNewKeyResult({ ...newKeyResult, unit: e.target.value } as typeof newKeyResult)} 
                          placeholder="%" 
                          className="bg-muted/50 border-border rounded-xl"
                        />
                      </div>
                    </div>
                    <Button size="lg" onClick={() => onAddKeyResult(goal.id)}  className="w-full rounded-xl font-bold uppercase tracking-wide">                      Salvar resultado
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {goal.key_results && goal.key_results.length > 0 ? (
              <div className="space-y-3">
                {goal.key_results.map((kr: KeyResult) => {
                  const krProgress = (kr.current_value / kr.target_value) * 100;
                  return (
                    <div key={kr.id} className="p-3 rounded-xl bg-muted/20 border border-border/50 group/kr">
                      <div className="flex justify-between items-start gap-3 mb-2">
                        <span className="text-caption font-bold text-foreground uppercase tracking-tight group-hover/kr:text-primary transition-colors truncate">
                          {kr.title}
                        </span>
                        <span className="text-caption text-muted-foreground whitespace-nowrap">
                          {kr.current_value}<span className="text-caption mx-0.5 text-muted-foreground">/</span>{kr.target_value} {kr.unit}
                        </span>
                      </div>
                      <div className="relative h-1 w-full bg-muted/50 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${krProgress}%` }}
                          className="absolute inset-y-0 left-0 bg-primary/60 rounded-full"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 flex flex-col items-center justify-center border-2 border-dashed border-border/50 rounded-2xl">
                <Target className="w-8 h-8 text-muted-foreground mb-2 opacity-30" />
                <p className="text-caption font-semibold text-muted-foreground uppercase tracking-wider">Nenhum resultado vinculado</p>
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-4 border-t border-border/50">
            {!isCompleted && (
              <Button size="lg" 
                variant="outline" 
                 className="flex-1 rounded-xl border-success/40 bg-success/10 text-success font-semibold uppercase tracking-wider text-caption hover:bg-success/20 transition-all shadow-lg hover:shadow-glow-success" 
                onClick={() => onUpdateGoal({ goalId: goal.id, updates: { status: "completed", progress_percent: 100 } })}
              >
                <CheckCircle2 className="h-3.5 w-3.5 mr-2" /> Concluir meta
              </Button>
            )}
            <Button size="lg" 
              variant="ghost" 
               className="px-4 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 font-semibold uppercase tracking-wider text-caption transition-all" 
              onClick={() => setConfirmarCancelamento(true)}
            >
              Excluir meta
            </Button>
          </div>
        </CardContent>
      </Card>
      <ConfirmDialog
        open={confirmarCancelamento}
        onOpenChange={setConfirmarCancelamento}
        variant="danger"
        title={`Excluir a meta "${goal.title}"?`}
        description="O progresso e os resultados-chave dela somem junto para toda a equipe."
        confirmText="Excluir meta"
        cancelText="Manter"
        onConfirm={() => {
          setConfirmarCancelamento(false);
          onDeleteGoal(goal.id);
        }}
        onCancel={() => setConfirmarCancelamento(false)}
      />
    </motion.div>
  );
}
