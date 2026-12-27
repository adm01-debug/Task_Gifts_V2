import { useState, useCallback, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Check, ChevronRight, Gift, Sparkles, Trophy } from "lucide-react";
import {
  useOnboardingProgress,
  useCompleteOnboardingStep,
  useClaimOnboardingReward,
  ONBOARDING_STEPS,
} from "@/hooks/useOnboarding";
import { onboardingService } from "@/services/onboardingService";
import confetti from "canvas-confetti";
import { useAuth } from "@/hooks/useAuth";
import { useExperiment } from "@/hooks/useExperiment";

interface OnboardingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function OnboardingModal({ open, onOpenChange }: OnboardingModalProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  // Anexo A24: teste A/B da primeira tela do onboarding. Sem usuario o
  // resultado e sempre o controle (tutorial), o que mantem o fluxo atual.
  const experimentoDaAbertura = useExperiment("onboarding_abertura", {
    variantes: ["tutorial", "checklist"],
    sujeito: user?.id,
  });
  const { ehVariante: ehVarianteDaAbertura, expor: exporAbertura } = experimentoDaAbertura;
  const { data: progress, isLoading } = useOnboardingProgress();
  const completeStep = useCompleteOnboardingStep();
  const claimReward = useClaimOnboardingReward();
  const [currentView, setCurrentView] = useState<"tutorial" | "checklist">(
    ehVarianteDaAbertura("checklist") ? "checklist" : "tutorial",
  );

  useEffect(() => {
    if (open) exporAbertura();
  }, [open, exporAbertura]);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [claimingStepIds, setClaimingStepIds] = useState<Set<string>>(new Set());
  const [completingStepIds, setCompletingStepIds] = useState<Set<string>>(new Set());

  const tutorialSlides = useMemo(() => [
    {
      icon: "🎮",
      title: "Bem-vindo ao Task Gifts!",
      description:
        "Uma plataforma gamificada para seu desenvolvimento profissional. Ganhe XP, suba de nível e conquiste recompensas!",
    },
    {
      icon: "⭐",
      title: "Ganhe XP e suba de nível",
      description:
        "Complete missões, faça check-in pontual e participe de treinamentos para acumular XP e evoluir seu perfil.",
    },
    {
      icon: "🪙",
      title: "Acumule moedas",
      description:
        "Suas conquistas rendem moedas que podem ser trocadas por benefícios reais na loja de recompensas.",
    },
    {
      icon: "🏆",
      title: "Compita e colabore",
      description:
        "Participe dos rankings, envie kudos para colegas e ajude seu departamento a alcançar o topo!",
    },
  ], []);

  const handleTutorialNext = useCallback(() => {
    if (tutorialStep < tutorialSlides.length - 1) {
      setTutorialStep(prev => prev + 1);
    } else {
      completeStep.mutate("welcome");
      setCurrentView("checklist");
    }
  }, [tutorialStep, tutorialSlides.length, completeStep]);

  const handleStepAction = useCallback(async (stepId: string, route?: string) => {
    setCompletingStepIds(prev => new Set(prev).add(stepId));
    try {
      await completeStep.mutateAsync(stepId);
      if (route) {
        onOpenChange(false);
        navigate(route);
      }
    } finally {
      setCompletingStepIds(prev => {
        const next = new Set(prev);
        next.delete(stepId);
        return next;
      });
    }
  }, [completeStep, onOpenChange, navigate]);

  const handleClaimReward = useCallback(async (stepId: string) => {
    setClaimingStepIds(prev => new Set(prev).add(stepId));
    try {
      // Check if this will be the last reward to claim (all steps will be complete after this)
      const willCompleteAll = !!progress &&
        progress.rewards_claimed.length === ONBOARDING_STEPS.length - 1 &&
        !progress.rewards_claimed.includes(stepId);
      
      await claimReward.mutateAsync(stepId);
      
      // Celebrate if all rewards are now claimed
      if (willCompleteAll) {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });
      }
    } finally {
      setClaimingStepIds(prev => {
        const next = new Set(prev);
        next.delete(stepId);
        return next;
      });
    }
  }, [progress, claimReward]);

  const completionPercentage = onboardingService.getCompletionPercentage(progress);
  const isComplete = onboardingService.isOnboardingComplete(progress);

  if (isLoading) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} size="md" bodyClassName="p-0">
        <AnimatePresence mode="wait">
          {currentView === "tutorial" ? (
            <motion.div
              key="tutorial"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-6"
            >
              <div className="text-center space-y-6">
                <motion.div
                  key={tutorialStep}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="text-7xl mb-4"
                >
                  {tutorialSlides[tutorialStep].icon}
                </motion.div>

                <motion.div
                  key={`text-${tutorialStep}`}
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.1 }}
                >
                  <h2 className="text-2xl font-bold mb-2">
                    {tutorialSlides[tutorialStep].title}
                  </h2>
                  <p className="text-muted-foreground">
                    {tutorialSlides[tutorialStep].description}
                  </p>
                </motion.div>

                <div className="flex justify-center gap-2">
                  {tutorialSlides.map((_, i) => (
                    <div
                      key={i}
                      className={`w-2 h-2 rounded-full transition-colors ${
                        i === tutorialStep ? "bg-primary" : "bg-muted"
                      }`}
                    />
                  ))}
                </div>

                <Button onClick={handleTutorialNext} className="w-full" size="lg">
                  {tutorialStep < tutorialSlides.length - 1 ? (
                    <>
                      Próximo
                      <ChevronRight className="w-4 h-4 ml-2" />
                    </>
                  ) : (
                    <>
                      Começar jornada
                      <Sparkles className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="checklist"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex flex-col max-h-[85vh]"
            >
              <DialogHeader className="p-6 pb-4 border-b">
                <DialogTitle className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-warning-strong" />
                  Primeiros passos
                </DialogTitle>
                <div className="mt-3">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Progresso</span>
                    <span className="font-medium">{completionPercentage}%</span>
                  </div>
                  <Progress
            aria-label="Progresso do onboarding" value={completionPercentage} className="h-2" />
                </div>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {ONBOARDING_STEPS.map((step, index) => {
                  const isCompleted = progress?.completed_steps.includes(step.id);
                  const isClaimed = progress?.rewards_claimed.includes(step.id);
                  const canClaim = isCompleted && !isClaimed;

                  return (
                    <motion.div
                      key={step.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className={`p-4 rounded-lg border transition-all ${
                        isCompleted
                          ? "bg-success/10 border-success/40"
                          : "bg-card hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center text-xl ${
                            isCompleted
                              ? "bg-success/10 text-success"
                              : "bg-muted"
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="w-5 h-5" />
                          ) : (
                            step.icon
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-medium ${
                                isCompleted ? "line-through text-muted-foreground" : ""
                              }`}
                            >
                              {step.title}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground mt-0.5">
                            {step.description}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <Badge variant="secondary" className="text-xs">
                              +{step.xpReward} XP
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              +{step.coinReward} 🪙
                            </Badge>
                          </div>
                        </div>

                        <div className="flex-shrink-0">
                          {canClaim ? (
                            <Button
                              size="sm"
                              onClick={() => handleClaimReward(step.id)}
                              disabled={claimingStepIds.has(step.id)}
                              className="bg-gradient-to-r from-warning/10 to-warning/10 hover:from-warning/10 hover:to-warning/10"
                            >
                              <Gift className="w-4 h-4 mr-1" />
                              {claimingStepIds.has(step.id) ? "..." : "Resgatar"}
                            </Button>
                          ) : isClaimed ? (
                            <Badge variant="success">
                              <Check className="w-3 h-3 mr-1" />
                              Resgatado
                            </Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStepAction(step.id, step.route)}
                              disabled={completingStepIds.has(step.id)}
                            >
                              {completingStepIds.has(step.id) ? "..." : (step.route ? "Ir" : "Concluir")}
                              <ChevronRight className="w-4 h-4 ml-1" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {isComplete && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 border-t bg-gradient-to-r from-success/10 to-success/5 dark:from-success/20 dark:to-success/15"
                >
                  <div className="text-center">
                    <Trophy className="w-8 h-8 mx-auto text-warning-strong mb-2" />
                    <h3 className="font-bold text-lg">Parabéns!</h3>
                    <p className="text-sm text-muted-foreground">
                      Você completou o onboarding. Boa jornada!
                    </p>
                    <Button
                      className="mt-3"
                      onClick={() => onOpenChange(false)}
                    >
                      Começar a explorar
                    </Button>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
