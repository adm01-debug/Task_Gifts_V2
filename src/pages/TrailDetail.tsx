import { useState, useEffect, useCallback } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useBreadcrumbLabel } from "@/contexts/BreadcrumbLabelContext";
import { BackLink } from "@/components/navigation/BackLink";
import { motion, AnimatePresence } from "framer-motion";
import { 
   BookOpen, Clock, Star, Trophy, Play, TrendingUp,
  CheckCircle2, Video, FileText, HelpCircle, Layers,
  ChevronRight, Lock, Sparkles, Award, Pencil
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import { useTrailWithModules, useUserEnrollments, useModuleProgress, useEnrollInTrail, useStartModule, useCompleteModule } from "@/hooks/useTrails";
import { useRBAC } from "@/hooks/useRBAC";
import TrailModuleEditor from "@/components/trails/TrailModuleEditor";
import { useAuth } from "@/hooks/useAuth";
import type { TrailModule, ModuleProgress } from "@/services/trailsService";
import { PageShell } from "@/components/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { formatNumber } from "@/lib/format";
import ModuleViewer from "@/components/lms/ModuleViewer";
import { useFlow } from "@/hooks/useFlow";
import { Spinner } from "@/components/ui/spinner";

const contentTypeConfig = {
  video: { icon: Video, label: "Vídeo", color: "text-destructive" },
  text: { icon: FileText, label: "Texto", color: "text-blue-500" },
  quiz: { icon: HelpCircle, label: "Quiz", color: "text-warning-strong" },
  flashcard: { icon: Layers, label: "Flashcards", color: "text-purple-500" },
  infographic: { icon: FileText, label: "Infográfico", color: "text-success" },
  simulation: { icon: Play, label: "Simulação", color: "text-cyan-500" },
  checklist: { icon: CheckCircle2, label: "Checklist", color: "text-success" },
};

function ModuleCard({
  module,
  progress,
  isLocked,
  isActive,
  isOpening = false,
  onClick,
}: {
  module: TrailModule;
  progress?: ModuleProgress;
  isLocked: boolean;
  isActive: boolean;
  /** Enquanto o servidor marca o modulo como iniciado (POST). */
  isOpening?: boolean;
  onClick: () => void;
}) {
  const config = contentTypeConfig[module.content_type];
  const Icon = config.icon;
  const isCompleted = !!progress?.completed_at;

  return (
    <motion.div
      whileHover={!isLocked ? { scale: 1.02 } : {}}
      whileTap={!isLocked ? { scale: 0.98 } : {}}
    >
      <Card
        className={`cursor-pointer transition-all duration-300 ${
          isActive 
            ? "border-primary bg-primary/5 shadow-lg shadow-glow-primary" 
            : isCompleted
              ? "border-success/40 bg-success/10"
              : isLocked
                ? "opacity-60 cursor-not-allowed"
                : "hover:border-primary/30"
        }`}
        onClick={!isLocked && !isOpening ? onClick : undefined}
        aria-busy={isOpening || undefined}
        role="button"
        tabIndex={isLocked ? -1 : 0}
        aria-label={module.title}
        onKeyDown={(evento) => {
          if (isLocked || isOpening) return;
          if (evento.key === "Enter" || evento.key === " ") {
            evento.preventDefault();
            onClick();
          }
        }}
      >
        <CardContent className="p-4 flex items-center gap-4 min-w-0">
          <div className={`p-3 rounded-xl ${
            isCompleted 
              ? "bg-success/10" 
              : isLocked 
                ? "bg-muted" 
                : "bg-primary/10"
          }`}>
            {isCompleted ? (
              <CheckCircle2 className="h-6 w-6 text-success" />
            ) : isLocked ? (
              <Lock className="h-6 w-6 text-muted-foreground" />
            ) : (
              <Icon className={`h-6 w-6 ${config.color}`} />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="outline" className="text-xs">
                {config.label}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {module.duration_minutes} min
              </span>
            </div>
            <h4 className="break-words font-medium truncate">{module.title}</h4>
            {module.description && (
              <p className="break-words text-sm text-muted-foreground line-clamp-1">
                {module.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="gap-1">
              <Star className="h-3 w-3 text-warning-strong" />
              {formatNumber(module.xp_reward)}
            </Badge>
            {isOpening ? (
              <Spinner className="h-5 w-5 text-primary" aria-label="Abrindo módulo" />
            ) : (
              !isLocked && !isCompleted && (
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              )
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function TrailDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const { data: trail, isLoading: trailLoading, isError: trailErro, refetch: refazerTrilha } = useTrailWithModules(id || "");
  const { data: enrollments = [] } = useUserEnrollments();
  const { data: moduleProgressList = [] } = useModuleProgress(
    trail?.modules.map(m => m.id) || []
  );

  const enrollMutation = useEnrollInTrail();
  const startModuleMutation = useStartModule();
  const completeModuleMutation = useCompleteModule();
  // Etapa 199: funil da trilha — do modulo aberto ate' a conclusao gravada.
  const funilDaTrilha = useFlow("trilha_modulo");

  // Modulo aberto e estado da URL (?modulo=id): Voltar do sistema fecha o
  // viewer, recarregar reabre o mesmo modulo e links de "continuar" funcionam.
  const [searchParams, setSearchParams] = useSearchParams();
  const moduloNaUrl = searchParams.get("modulo");
  const [activeModuleId, setActiveModuleId] = useState<string | null>(moduloNaUrl);
  const [abrindoModuloId, setAbrindoModuloId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const showViewer = !!moduloNaUrl;

  const { isAdmin, isManager } = useRBAC();
  const canAuthor = isAdmin || isManager;

  const enrollment = enrollments.find(e => e.trail_id === id);
  const isEnrolled = !!enrollment;
  const progressMap = new Map(moduleProgressList.map(p => [p.module_id, p]));

  // Calculate progress
  const completedModules = moduleProgressList.filter(p => p.completed_at).length;
  const totalModules = trail?.modules.length || 0;
  const progressPercent = totalModules > 0 
    ? Math.round((completedModules / totalModules) * 100) 
    : 0;

  // Sem modulo na URL, sugere o primeiro incompleto (nao abre o viewer).
  useEffect(() => {
    if (moduloNaUrl) {
      if (moduloNaUrl !== activeModuleId) setActiveModuleId(moduloNaUrl);
      return;
    }
    if (trail?.modules && isEnrolled && !activeModuleId) {
      const firstIncomplete = trail.modules.find(
        m => !progressMap.get(m.id)?.completed_at
      );
      if (firstIncomplete) {
        setActiveModuleId(firstIncomplete.id);
      }
    }
  }, [trail, isEnrolled, progressMap, activeModuleId, moduloNaUrl]);

  const handleEnroll = async () => {
    if (id) {
      await enrollMutation.mutateAsync(id);
    }
  };

  /** Fecha o viewer. Se o modulo foi aberto por push, o Voltar do sistema
   *  tambem fecha; aqui o botao Fechar apenas remove o parametro. */
  const fecharViewer = useCallback(() => {
    const proximo = new URLSearchParams(searchParams);
    proximo.delete("modulo");
    setSearchParams(proximo, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleModuleClick = async (module: TrailModule) => {
    if (startModuleMutation.isPending) return;
    setAbrindoModuloId(module.id);
    funilDaTrilha.start();
    try {
      await startModuleMutation.mutateAsync(module.id);
    } catch (erro) {
      funilDaTrilha.fail(erro instanceof Error ? erro.message.slice(0, 80) : "desconhecido");
      toast.error("Não foi possível abrir o módulo. Tente novamente.");
      console.error("Falha ao iniciar módulo", erro);
      return;
    } finally {
      setAbrindoModuloId(null);
    }
    setActiveModuleId(module.id);
    const proximo = new URLSearchParams(searchParams);
    proximo.set("modulo", module.id);
    // Com o modulo ja aberto (seta do proximo/continuar) troca no lugar; sem
    // modulo aberto empilha, para o Voltar fechar o viewer em vez de sair.
    setSearchParams(proximo, { replace: !!moduloNaUrl });
  };

  const handleModuleComplete = async (score?: number) => {
    if (!activeModuleId || !trail) return;
    // Dois cliques em "Concluir" chamavam o serviço duas vezes, sem guarda.
    if (completeModuleMutation.isPending) return;

    const module = trail.modules.find(m => m.id === activeModuleId);
    if (!module) {
      funilDaTrilha.fail("modulo_ausente");
      return;
    }

    try {
      await completeModuleMutation.mutateAsync({
        moduleId: activeModuleId,
        score,
        xpReward: module.xp_reward,
        trailId: trail.id,
        totalModules,
        completedModules,
      });
    } catch (erro) {
      funilDaTrilha.fail(erro instanceof Error ? erro.message.slice(0, 80) : "desconhecido");
      throw erro;
    }
    funilDaTrilha.done();

    fecharViewer();

    // Move to next module
    const currentIndex = trail.modules.findIndex(m => m.id === activeModuleId);
    if (currentIndex < trail.modules.length - 1) {
      setActiveModuleId(trail.modules[currentIndex + 1].id);
    }
  };

  // Titulo dinamico ainda desconhecido: titulo generico com a mesma altura do
  // header final (sem salto) e esqueleto no lugar do conteudo.
  if (trailLoading) {
    return (
      <PageShell margemPropria title="Trilha" backFallback="/trails">
        <div className="container max-w-7xl mx-auto px-4 py-8 md:py-12 pb-24 space-y-8">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-48 w-full" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-4">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
            <div className="lg:col-span-4">
              <Skeleton className="h-72 w-full" />
            </div>
          </div>
        </div>
      </PageShell>
    );
  }

  if (trailErro) {
    return (
      <PageShell margemPropria title="Trilha" backFallback="/trails">
        <div className="container max-w-7xl mx-auto px-4 py-12">
          <ErrorState
            compact
            title="Não foi possível carregar a trilha"
            description="Verifique a conexão e tente de novo."
            onRetry={() => void refazerTrilha()}
            homeTo="/trails"
            homeLabel="Ver trilhas"
          />
        </div>
      </PageShell>
    );
  }

  if (!trail) {
    return (
      <PageShell margemPropria title="Trilha" backFallback="/trails">
        <div className="min-h-[50vh] flex flex-col items-center justify-center text-center gap-2">
          <h2 className="text-2xl font-bold">Trilha não encontrada</h2>
          <BackLink to="/trails" label="Trilhas" />
        </div>
      </PageShell>
    );
  }

  const activeModule = trail.modules.find(m => m.id === moduloNaUrl);

  return (
    <PageShell
      margemPropria
      title={trail.title}
      backFallback="/trails"
      // Com o modulo aberto, o Voltar da pagina fecha o viewer (sai do ?modulo=)
      // antes de sair da trilha.
      onBack={showViewer ? fecharViewer : undefined}
    >
      {/* Page Header Background Decoration */}
      <div className="absolute top-0 left-0 w-full h-[350px] bg-gradient-to-b from-primary/10 via-primary/5 to-transparent pointer-events-none" />
      
      <div className="container max-w-7xl mx-auto px-4 py-8 md:py-12 pb-24 relative">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Main Content (Left Column) */}
          <div className="min-w-0 lg:col-span-8 space-y-8">
            {/* Trail Header Card */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <Card variant="premium" className="overflow-hidden border-none shadow-lg">
                <div className="relative p-6">
                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-4">
                      <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 font-semibold uppercase tracking-wider text-caption">
                        Trilha de especialização
                      </Badge>
                    </div>

                    {canAuthor && (
                      <div className="mb-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setShowEditor(true)}
                        >
                          <Pencil className="h-4 w-4" />
                          Editar módulos
                        </Button>
                      </div>
                    )}
                    
                    <p className="text-corpo text-muted-foreground max-w-2xl mb-4 leading-relaxed">
                      {trail.description}
                    </p>
                    
                    <div className="flex flex-wrap gap-4">
                      <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-background/50 backdrop-blur-md border border-border/50">
                        <Clock className="h-4 w-4 text-primary" />
                        <span className="text-sm font-bold">{trail.estimated_hours}h estimadas</span>
                      </div>
                      <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-background/50 backdrop-blur-md border border-border/50">
                        <Layers className="h-4 w-4 text-primary" />
                        <span className="text-sm font-bold">{totalModules} módulos</span>
                      </div>
                      <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-background/50 backdrop-blur-md border border-border/50">
                        <Star className="h-4 w-4 text-warning-strong" />
                        <span className="text-sm font-bold">{formatNumber(trail.xp_reward)} XP</span>
                      </div>
                    </div>
                  </div>
                </div>

                {isEnrolled && (
                 <div className="bg-muted/10 p-8 border-t border-border/30 relative overflow-hidden group/progress">
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent opacity-0 group-hover/progress:opacity-100 transition-opacity duration-700" />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
                            <TrendingUp className="h-5 w-5 text-primary" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-caption font-semibold uppercase tracking-wider text-muted-foreground">Progresso</span>
                            <span className="text-sm font-bold text-foreground">Otimização de carreira</span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-2xl font-bold text-primary tracking-wide">
                            {progressPercent}%
                          </span>
                        </div>
                      </div>
                      <div className="h-3 w-full bg-muted/30 rounded-full overflow-hidden p-0.5 border border-white/5">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${progressPercent}%` }}
                          transition={{ duration: 1, ease: "easeOut" }}
                          className="h-full bg-primary rounded-full shadow-[0_0_15px_hsl(var(--primary) /0.5)] relative overflow-hidden"
                        >
                          <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.3)_50%,transparent_100%)] animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
                        </motion.div>
                      </div>
                      <div className="flex justify-between mt-4">
                        <div className="flex items-center gap-1.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-success/10" />
                          <span className="text-caption font-semibold text-muted-foreground uppercase tracking-wider">{completedModules} concluídos</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/30" />
                          <span className="text-caption font-semibold text-muted-foreground uppercase tracking-wider">{totalModules - completedModules} pendentes</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            </motion.div>

            {/* Modules Section */}
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl font-bold tracking-tight flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <BookOpen className="h-5 w-5 text-primary" />
                  </div>
                  Conteúdo do programa
                </h2>
                {isEnrolled && (
                   <Badge variant="secondary" className="max-w-full font-bold">
                     <span className="truncate">Próximo: {trail.modules[completedModules]?.title || "Concluído"}</span>
                   </Badge>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4">
                {trail.modules.map((module, index) => {
                  const progress = progressMap.get(module.id);
                  const prevCompleted = index === 0 || progressMap.get(trail.modules[index - 1].id)?.completed_at;
                  const isLocked = !isEnrolled || (index > 0 && !prevCompleted);

                  return (
                    <motion.div
                      key={module.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <ModuleCard
                        module={module}
                        progress={progress}
                        isLocked={isLocked}
                        isActive={activeModuleId === module.id}
                        isOpening={abrindoModuloId === module.id}
                        onClick={() => handleModuleClick(module)}
                      />
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sidebar (Right Column) */}
          <div className="min-w-0 lg:col-span-4 space-y-8">
            {/* Primary Action Card */}
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }}>
              {!isEnrolled ? (
                <Card variant="premium" className="overflow-hidden border-primary/20 group">
                  <CardContent className="p-8 text-center space-y-6">
                    <div className="relative mx-auto w-12 h-12">
                       <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
                       <div className="relative w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                         <Sparkles className="h-6 w-6 text-primary" />
                       </div>
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-2xl font-bold tracking-tight">Liberar acesso</h3>
                      <p className="text-muted-foreground">
                        Inscreva-se agora para começar a trilha e conquistar recompensas exclusivas.
                      </p>
                    </div>
                    <Button 
                      className="w-full gap-2"
                      onClick={handleEnroll}
                      disabled={enrollMutation.isPending}
                    >
                      {enrollMutation.isPending ? (
                        <Spinner className="h-6 w-6 border-white/30 border-t-white" />
                      ) : (
                        <>
                          <Play className="h-5 w-5 fill-current" />
                          Iniciar agora
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              ) : progressPercent >= 100 ? (
                <Card className="border-success/40 bg-gradient-to-br from-success/10 via-background to-success/10 overflow-hidden">
                  <CardContent className="p-8 text-center space-y-6">
                    <div className="relative mx-auto w-12 h-12">
                       <motion.div 
                        animate={{ rotate: [0, 10, -10, 10, 0] }}
                        transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 3 }}
                       >
                         <Award className="h-12 w-12 text-success" />
                       </motion.div>
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-2xl font-bold tracking-tight text-success">Excelência atingida</h3>
                      <p className="text-muted-foreground font-medium">
                        Você dominou todos os conceitos desta trilha com maestria!
                      </p>
                    </div>
                    {trail.badge_name && (
                      <div className="p-4 rounded-2xl bg-success/10 border border-success/40 flex flex-col items-center gap-2">
                        <span className="text-4xl">{trail.badge_icon}</span>
                        <span className="font-semibold text-xs tracking-wider uppercase">{trail.badge_name}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <Card variant="stat" className="bg-card/50 backdrop-blur-xl border-border/50">
                  <CardHeader>
                    <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Seu andamento</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="flex justify-between items-end border-b border-border/50 pb-4">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Concluídos</p>
                        <p className="text-metrica">{completedModules}/{totalModules}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
                        <Star className="h-5 w-5 text-warning-strong" />
                      </div>
                      <div>
                        <p className="text-caption font-bold text-muted-foreground uppercase tracking-wider">XP acumulado</p>
                        <p className="font-bold text-warning-strong">
                          {moduleProgressList.filter(p => p.completed_at).reduce((acc, p) => {
                            const mod = trail.modules.find(m => m.id === p.module_id);
                            return acc + (mod?.xp_reward || 0);
                          }, 0)} XP
                        </p>
                      </div>
                    </div>

                    <Button size="lg" 
                       className="w-full font-bold tracking-wide uppercase"                      onClick={() => {
                        const next = trail.modules[completedModules];
                        if (next) handleModuleClick(next);
                      }}
                    >
                      Continuar aprendizado
                    </Button>
                  </CardContent>
                </Card>
              )}
            </motion.div>

            {/* Rewards Card */}
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }}>
              <Card className="border-border/50 bg-card/30 backdrop-blur-md">
                <CardHeader>
                  <CardTitle className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-primary" />
                    Prêmios da trilha
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-warning/10 to-transparent border-l-4 border-warning/40 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Star className="h-6 w-6 text-warning-strong" />
                      <div>
                        <p className="font-bold text-lg">+{formatNumber(trail.xp_reward)}</p>
                        <p className="text-caption font-bold text-muted-foreground uppercase tracking-wider">XP de bônus</p>
                      </div>
                    </div>
                  </div>
                  
                  {trail.coin_reward > 0 && (
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-warning/10 to-transparent border-l-4 border-warning/40 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">🪙</span>
                        <div>
                          <p className="font-bold text-lg">+{formatNumber(trail.coin_reward)}</p>
                          <p className="text-caption font-bold text-muted-foreground uppercase tracking-wider">Moedas</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {trail.badge_name && (
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-primary/10 to-transparent border-l-4 border-primary flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{trail.badge_icon}</span>
                        <div>
                          <p className="font-bold text-lg">{trail.badge_name}</p>
                          <p className="text-caption font-bold text-muted-foreground uppercase tracking-wider">Medalha da trilha</p>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Module Viewer Modal */}
      <AnimatePresence>
        {showViewer && activeModule && (
          <SectionErrorBoundary sectionName="Visualizador de Módulo">
            <ModuleViewer
              module={activeModule}
              onComplete={handleModuleComplete}
              onClose={fecharViewer}
              nextModuleTitle={
                trail.modules[trail.modules.findIndex(m => m.id === activeModule.id) + 1]?.title
              }
              onNext={() => {
                const proximo = trail.modules[trail.modules.findIndex(m => m.id === activeModule.id) + 1];
                if (!proximo) return;
                setActiveModuleId(proximo.id);
                const params = new URLSearchParams(searchParams);
                params.set("modulo", proximo.id);
                setSearchParams(params, { replace: true });
              }}
            />
          </SectionErrorBoundary>
        )}
      </AnimatePresence>

      {canAuthor && (
        <TrailModuleEditor
          trailId={trail.id}
          modules={trail.modules}
          open={showEditor}
          onOpenChange={setShowEditor}
        />
      )}
       </PageShell>
     );
   }
