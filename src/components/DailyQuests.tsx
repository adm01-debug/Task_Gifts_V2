import { motion } from "framer-motion";
import { Target, Clock, CheckCircle2, Flame, Sparkles, Coins } from "lucide-react";
import { useState, useMemo, useCallback, memo, useEffect } from "react";
import { cn } from "@/lib/utils";
import { useAllMissions, useClaimMissionReward } from "@/hooks/useMissions";
import { useCurrentProfile } from "@/hooks/useProfiles";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import type { MissionWithProgress } from "@/services/missionsService";
import { tempoAteViradaDoDia } from "@/lib/diaLocal";

const DailyQuestsComponent = () => {
  const [claimingIds, setClaimingIds] = useState<Set<string>>(new Set());
  const { data: missions = [], isLoading } = useAllMissions();
  const { data: profile } = useCurrentProfile();
  const claimMutation = useClaimMissionReward();

  const dailyMissions = useMemo(() => 
    missions.filter(m => m.frequency === "daily"), 
    [missions]
  );

  const { completedCount, claimableCount } = useMemo(() => ({
    completedCount: dailyMissions.filter(m => m.progress?.completed_at).length,
    claimableCount: dailyMissions.filter(m => m.progress?.completed_at && !m.progress?.claimed).length,
  }), [dailyMissions]);

  const handleClaim = useCallback((mission: MissionWithProgress) => {
    if (mission.progress?.id) {
      const progressId = mission.progress.id;
      setClaimingIds(prev => new Set(prev).add(progressId));
      claimMutation.mutate(progressId, {
        onSettled: () => setClaimingIds(prev => {
          const next = new Set(prev);
          next.delete(progressId);
          return next;
        }),
      });
    }
  }, [claimMutation]);

  // Era um useMemo com lista de dependencias vazia: o contador congelava no
  // valor da primeira renderizacao e usava a meia-noite do relogio do aparelho,
  // nao a virada do dia em Sao Paulo, que e quando as missoes diarias zeram.
  const [tempoRestante, setTempoRestante] = useState(tempoAteViradaDoDia);
  useEffect(() => {
    const id = setInterval(() => setTempoRestante(tempoAteViradaDoDia()), 60_000);
    return () => clearInterval(id);
  }, []);

  if (isLoading) {
    return (
<<<<<<< HEAD
      <div className="bg-card/40 backdrop-blur-xl rounded-3xl border border-border overflow-hidden shadow-lg h-full flex flex-col relative" data-clip="anel">        <div className="p-8 border-b border-border bg-muted/60 relative">
=======
      <div className="bg-card/40 backdrop-blur-xl rounded-3xl border border-border overflow-hidden shadow-lg h-full flex flex-col relative" data-clip="anel">
        <div className="p-8 border-b border-border bg-muted/60 relative">
>>>>>>> 9e610d7c (feat(design): E076 - camadas de sobreposicao com nome)
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <Skeleton variant="glow" shape="card" className="w-14 h-14 rounded-2xl" />
              <div className="space-y-2">
                <Skeleton variant="shimmer" className="h-4 w-32" />
                <Skeleton variant="shimmer" className="h-2.5 w-24" />
              </div>
            </div>
            <Skeleton variant="subtle" shape="pill" className="h-9 w-24" />
          </div>
          <div className="space-y-3">
            <div className="flex justify-between">
              <Skeleton variant="shimmer" className="h-3 w-28" />
              <Skeleton variant="shimmer" className="h-3 w-20" />
            </div>
            <Skeleton variant="shimmer" className="h-2 w-full rounded-full" />
          </div>
        </div>
        <div className="p-4 space-y-3 flex-1">
          {[1, 2, 3].map((i) => (
            <div key={i} className="p-4 rounded-2xl bg-muted/60 border border-transparent flex items-center gap-4">
              <Skeleton variant="glow" shape="card" className="w-10 h-10 rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="flex justify-between">
                  <Skeleton variant="shimmer" className="h-3.5 w-32" />
                  <Skeleton variant="shimmer" className="h-3 w-12" />
                </div>
                <Skeleton variant="shimmer" className="h-1.5 w-full rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-card/40 backdrop-blur-xl rounded-3xl border border-border overflow-hidden shadow-lg h-full flex flex-col" data-clip="anel"
    >
      <div className="p-6 border-b border-border bg-muted/60">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/20 flex items-center justify-center shadow-glow-sm">
              <Target className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground leading-none mb-1">Missões de combate</h3>
              <p className="text-caption text-muted-foreground">Objetivos diários ativos</p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-background/60 border border-border">
            <Clock className="w-3.5 h-3.5 text-primary" />
            <span className="text-caption font-semibold text-foreground">{tempoRestante} restantes</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between items-end">
            <span className="text-caption text-muted-foreground">Sincronização: {Math.round((completedCount / (dailyMissions.length || 1)) * 100)}%</span>
            <span className="text-caption font-semibold text-primary">{completedCount}/{dailyMissions.length} concluídas</span>
          </div>
          <Progress
            aria-label="Progresso das missões do dia"
            value={dailyMissions.length > 0 ? (completedCount / dailyMissions.length) * 100 : 0}
            className="h-2"
          />
        </div>

        {claimableCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 p-3 rounded-2xl bg-success/10 border border-success/40 flex items-center justify-between gap-3 flex-wrap"
          >
            <div className="flex items-center gap-3">
              <Sparkles className="w-4 h-4 text-success animate-pulse" aria-hidden />
              <span className="text-caption font-semibold text-foreground">
                {claimableCount === 1 ? "1 recompensa esperando" : `${claimableCount} recompensas esperando`}
              </span>
            </div>
            <span className="text-caption font-semibold text-success-strong">Coletar abaixo ↓</span>
          </motion.div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
        <div className="space-y-1">
          {dailyMissions.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-center">
              <Target className="w-12 h-12 mb-4 text-muted-foreground" aria-hidden />
              <p className="text-caption font-semibold text-muted-foreground">Nenhuma missão diária ativa</p>
              <p className="text-caption text-muted-foreground">Novas missões aparecem na virada do dia.</p>
            </div>
          ) : (
            dailyMissions.map((mission, i) => {
              const currentValue = mission.progress?.current_value || 0;
              const isCompleted = !!mission.progress?.completed_at;
              const isClaimed = !!mission.progress?.claimed;
              const progressPercent = Math.min((currentValue / mission.target_value) * 100, 100);

              return (
                <motion.div
                  key={mission.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.05 }}
                  className={cn(
                    "relative p-4 rounded-2xl border transition-all duration-300 group",
                    isCompleted && !isClaimed 
                      ? "bg-success/10 border-success/40" 
                      : "bg-muted/60 border-transparent hover:border-border hover:bg-muted",
                    isClaimed && "opacity-40 grayscale"
                  )}
                >
                  <div className="flex items-start gap-4">
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center text-xl bg-muted border border-border transition-transform group-hover:scale-110",
                      isCompleted && !isClaimed && "animate-bounce"
                    )}>
                      {mission.icon}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className={cn(
                          "min-w-0 text-sm font-semibold line-clamp-2",
                          isClaimed ? "text-muted-foreground" : "text-foreground"
                        )}>
                          {mission.title}
                        </h4>
                        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                          <span className="text-caption font-semibold text-primary">+{mission.xp_reward} XP</span>
                          {mission.coin_reward > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-caption font-semibold text-muted-foreground">
                              <Coins className="h-3 w-3" aria-hidden />
                              {mission.coin_reward}
                            </span>
                          )}
                        </div>
                      </div>

                      {!isClaimed ? (
                        <Progress
                          aria-label={`Progresso de ${mission.title}`}
                          value={progressPercent}
                          valueText={`${currentValue} de ${mission.target_value}`}
                          className="h-1"
                        />
                      ) : (
                        <div className="flex items-center gap-1.5 text-caption font-semibold text-success-strong">
                          <CheckCircle2 className="w-3 h-3" aria-hidden /> Objetivo concluído
                        </div>
                      )}
                    </div>

                    {isCompleted && !isClaimed && mission.progress?.id && (
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => handleClaim(mission)}
                        disabled={claimingIds.has(mission.progress.id)}
                        className="shrink-0 h-8 px-4 rounded-xl bg-success/15 text-success-strong text-caption font-semibold border border-success/40"
                      >
                        {claimingIds.has(mission.progress.id) ? "Coletando…" : "Resgatar"}
                      </motion.button>
                    )}
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      </div>
      
      {/* O rodape mostrava "ACTIVE_OPS_STREAK: 7D" e "V4.0_DELTA" fixos: uma
          sequencia de 7 dias que nao vinha de lugar nenhum. Agora sai do perfil
          e do progresso real das missoes do dia. */}
      <div className="p-4 bg-muted/60 border-t border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flame className="w-3 h-3 text-warning-strong" aria-hidden />
          <span className="text-caption font-semibold text-muted-foreground">
            {profile ? `Sequência: ${profile.streak ?? 0} dias` : "Sequência: —"}
          </span>
        </div>
        <span className="text-caption font-semibold text-primary">
          {dailyMissions.length > 0
            ? `${completedCount} de ${dailyMissions.length} concluídas hoje`
            : "Sem missões hoje"}
        </span>
      </div>
    </motion.div>
  );
};

export const DailyQuestsLazy = memo(DailyQuestsComponent);
export const DailyQuests = DailyQuestsLazy;
