import { useState } from "react";
import { useUrlState } from "@/hooks/useUrlState";
import { Target, Plus, CheckCircle2, Clock, Shield, Zap, LayoutGrid } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useGoals } from "@/hooks/useGoals";
import { toast } from "@/components/ui/sonner";

import { PageWrapper } from "@/components/PageWrapper";
import { SEOHead } from "@/components/SEOHead";
import { useSEO } from "@/hooks/useSEO";
import { useIsMobile } from "@/hooks/use-mobile";
import { PageShell } from "@/components/navigation";
import { GoalCard } from "@/components/goals/GoalCard";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { ErrorState } from "@/components/ui/error-state";

export default function Goals() {
  const seoConfig = useSEO();
  const __isMobile = useIsMobile();
  const { goals, teamGoals, companyGoals, isLoading, isError, refetch, createGoal, updateGoal, createKeyResult, deleteGoal, isCreating } = useGoals();
  // A aba vive na URL: F5, Voltar e link compartilhado devolvem a mesma visao.
  const [abaMetas, setAbaMetas] = useUrlState("aba", "personal", ["personal", "team", "company"] as const);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<string | null>(null);
  const [newKeyResult, setNewKeyResult] = useState<{ title: string; target_value: number; metric_type: "percentage" | "number" | "currency" | "boolean"; unit: string }>({ title: "", target_value: 100, metric_type: "percentage", unit: "%" });
  const [newGoal, setNewGoal] = useState({ title: "", description: "", goal_type: "personal", priority: "medium", due_date: "" });

  const handleCreateGoal = () => {
    if (!newGoal.title.trim()) { toast({ title: "Título obrigatório", variant: "destructive" }); return; }
    createGoal({
      title: newGoal.title, description: newGoal.description || undefined,
      goal_type: newGoal.goal_type as "personal" | "team" | "company",
      priority: newGoal.priority as "low" | "medium" | "high",
      due_date: newGoal.due_date || undefined,
    });
    setNewGoal({ title: "", description: "", goal_type: "personal", priority: "medium", due_date: "" });
    setIsDialogOpen(false);
  };

  const renderGoalList = (list: typeof goals, emptyMessage: string) => (
    list.length === 0 ? (
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <div className="w-24 h-24 rounded-full bg-muted flex items-center justify-center mb-6 border border-border">
          <Target className="h-10 w-10 text-muted-foreground opacity-50" />
        </div>
        <h3 className="text-lg font-semibold text-foreground mb-2">{emptyMessage}</h3>
        <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider mb-8 max-w-xs">
          Você ainda não tem metas. Crie a primeira para acompanhar sua evolução.
        </p>
        <Button size="lg" onClick={() => setIsDialogOpen(true)} className="px-8 rounded-xl font-bold uppercase tracking-wide gap-2">          <Plus className="h-4 w-4" /> Nova meta
        </Button>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {list.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              selectedGoal={selectedGoal}
              setSelectedGoal={setSelectedGoal}
              newKeyResult={newKeyResult}
              setNewKeyResult={setNewKeyResult}
              onAddKeyResult={(goalId) => createKeyResult({ goal_id: goalId, ...newKeyResult })}
              onUpdateGoal={({ goalId, updates }) => updateGoal({ goalId, updates })}
              onDeleteGoal={deleteGoal}
            />
          ))}
        </AnimatePresence>
      </div>
    )
  );

  return (
    <PageShell
      margemPropria
      title="Metas"
      subtitle="Acompanhe seus objetivos e resultados-chave"
      icon={<Target className="w-6 h-6 text-primary" />}
      backFallback="/"
    >
      <PageWrapper pageName="Metas" className="container max-w-7xl px-4 pb-24 mx-auto">
        <SEOHead title={seoConfig.title} description={seoConfig.description} keywords={seoConfig.keywords} />
        
        <div className="space-y-6 pt-6">
          {/* Tactical Analytics Dashboard */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Metas ativas", value: goals.length, icon: Target, color: "text-primary", bg: "bg-primary/10" },
              { label: "Metas concluídas", value: goals.filter((g) => g.status === "completed").length, icon: CheckCircle2, color: "text-success", bg: "bg-success/10" },
              { label: "Em execução", value: goals.filter((g) => g.status === "active").length, icon: Clock, color: "text-warning-strong", bg: "bg-warning/10" },
              { label: "XP potencial", value: goals.reduce((acc, g) => acc + g.xp_reward, 0), icon: Zap, color: "text-blue-500", bg: "bg-blue-500/10" },
            ].map((stat, i) => (
              <motion.div 
                key={stat.label} 
                initial={{ opacity: 0, y: 20 }} 
                animate={{ opacity: 1, y: 0 }} 
                transition={{ delay: i * 0.1 }}
              >
                <Card className="relative overflow-hidden border border-border bg-card group">
                  <CardContent className="p-4 relative z-10">
                    <div className="flex items-center gap-3">
                      <div className={cn("shrink-0 rounded-lg p-2", stat.bg)}>
                        <stat.icon className={cn("h-4 w-4", stat.color)} />
                      </div>
                      <p className="min-w-0 flex-1 truncate text-caption text-muted-foreground">{stat.label}</p>
                      <p className="text-metrica shrink-0 text-foreground">{stat.value}</p>
                    </div>
                  </CardContent>
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-border to-transparent" />
                </Card>
              </motion.div>
            ))}
          </div>

          <div className="flex justify-end" data-tour="goals-header">
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button data-tour="create-goal-btn" size="sm">
                  <Plus className="mr-2 h-4 w-4" /> Nova meta
                </Button>
              </DialogTrigger>
              <DialogContent aria-describedby={undefined} size="md" className="bg-popover border-border rounded-2xl">
                <DialogHeader className="mb-6">
                  <DialogTitle className="text-lg font-semibold">Nova meta</DialogTitle>
                </DialogHeader>
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="goals-1" className="text-sm">Título *</Label>
                    <Input id="goals-1" value={newGoal.title} onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })} placeholder="Ex: Aumentar conversão do time" className="bg-background border-input rounded-lg h-10" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="goals-2" className="text-sm">Descrição</Label>
                    <Textarea id="goals-2" value={newGoal.description} onChange={(e) => setNewGoal({ ...newGoal, description: e.target.value })} placeholder="Como essa meta será medida..." className="bg-background border-input rounded-lg min-h-[80px]" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="goals-3" className="text-sm">Alcance</Label>
                      <Select value={newGoal.goal_type} onValueChange={(v) => setNewGoal({ ...newGoal, goal_type: v })}>
                        <SelectTrigger id="goals-3" className="bg-background border-input rounded-lg h-10"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-popover border-border"><SelectItem value="personal">Pessoal</SelectItem><SelectItem value="team">Time</SelectItem><SelectItem value="company">Empresa</SelectItem></SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="goals-4" className="text-sm">Prioridade</Label>
                      <Select value={newGoal.priority} onValueChange={(v) => setNewGoal({ ...newGoal, priority: v })}>
                        <SelectTrigger id="goals-4" className="bg-background border-input rounded-lg h-10"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-popover border-border"><SelectItem value="low">Baixa</SelectItem><SelectItem value="medium">Média</SelectItem><SelectItem value="high">Alta</SelectItem></SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="goals-5" className="text-sm">Prazo</Label>
                    <Input id="goals-5" type="date" value={newGoal.due_date} onChange={(e) => setNewGoal({ ...newGoal, due_date: e.target.value })} className="bg-background border-input rounded-lg h-10" />
                  </div>
                  <Button onClick={handleCreateGoal} className="w-full h-10" disabled={isCreating}>
                    {isCreating ? "Salvando…" : "Salvar meta"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <Tabs value={abaMetas} onValueChange={setAbaMetas} className="space-y-8">
            <div className="flex items-center justify-between border-b border-border pb-4 overflow-x-auto no-scrollbar">
              <TabsList className="bg-transparent h-auto p-0 flex gap-8">
                {[
                  { id: "personal", label: "Minhas metas", count: goals.length, icon: Shield },
                  { id: "team", label: "Equipe", count: teamGoals.length, icon: LayoutGrid },
                  { id: "company", label: "Empresa", count: companyGoals.length, icon: Zap },
                ].map((tab) => (
                  <TabsTrigger 
                    key={tab.id}
                    value={tab.id} 
                    className="data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none border-b-2 border-transparent data-[state=active]:border-primary rounded-none px-0 pb-4 h-auto text-caption font-semibold uppercase tracking-wider flex items-center gap-3 transition-all"
                  >
                    <tab.icon className="w-4 h-4" />
                    {tab.label}
                    <Badge variant="outline" className="bg-muted border-border text-caption font-semibold px-1.5 py-0">
                      {tab.count}
                    </Badge>
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <div className="min-h-[400px]" data-tour="goal-progress">
              {isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((i) => <div key={i} className="h-[400px] rounded-2xl bg-muted animate-pulse" />)}
                </div>
              ) : isError ? (
                <ErrorState
                  compact
                  title="Não foi possível carregar os objetivos"
                  description="Verifique a conexão e tente de novo."
                  onRetry={() => void refetch()}
                />
              ) : (
                <>
                  <TabsContent value="personal" className="mt-0 focus-visible:outline-none">{renderGoalList(goals, "Sem Objetivos Pessoais")}</TabsContent>
                  <TabsContent value="team" className="mt-0 focus-visible:outline-none">{renderGoalList(teamGoals, "Sem Objetivos de Time")}</TabsContent>
                  <TabsContent value="company" className="mt-0 focus-visible:outline-none">{renderGoalList(companyGoals, "Sem Objetivos Corporativos")}</TabsContent>
                </>
              )}
            </div>
          </Tabs>
        </div>
      </PageWrapper>
    </PageShell>
  );
}
