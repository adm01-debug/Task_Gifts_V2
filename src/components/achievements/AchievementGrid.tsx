import { useCallback, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, CheckCircle2, Zap, Star, Share2, Award, SearchX, Layers } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/sonner";
import { useRealceDeNotificacao } from "@/hooks/useDestaqueDeNotificacao";

const rarityConfig: Record<string, { 
  label: string; 
  color: string; 
  bgColor: string; 
  borderColor: string; 
  glow: string; 
  gradient: string;
  /** Cor do brilho da borda animada, já em rgba()/hsl() válido — não deriva de `color`. */
  borderGlow: string;
}> = {
  common: {
    label: "Recruta",
    color: "text-muted-foreground",
    bgColor: "bg-slate-500/10",
    borderColor: "border-slate-500/30",
    glow: "shadow-slate-500/10",
    gradient: "from-slate-500/20 to-transparent",
    borderGlow: "rgba(148,163,184,0.4)",
  },
  rare: {
    label: "Veterano",
    color: "text-cyan-400",
    bgColor: "bg-cyan-500/10",
    borderColor: "border-cyan-500/30",
    glow: "shadow-cyan-500/30 shadow-[0_0_20px_rgba(34,211,238,0.3)]",
    gradient: "from-cyan-500/20 to-transparent",
    borderGlow: "rgba(34,211,238,0.4)",
  },
  epic: {
    label: "Elite",
    color: "text-indigo-400",
    bgColor: "bg-indigo-500/10",
    borderColor: "border-indigo-500/30",
    glow: "shadow-indigo-500/40 shadow-[0_0_30px_rgba(99,102,241,0.4)]",
    gradient: "from-indigo-500/20 to-transparent",
    borderGlow: "rgba(129,140,248,0.4)",
  },
  legendary: {
    label: "Lenda",
    color: "text-warning-strong",
    bgColor: "bg-warning/10",
    borderColor: "border-warning/40",
    glow: "shadow-warning/50 shadow-[0_0_40px_hsl(var(--warning)/0.5)]",
    gradient: "from-warning/10 to-transparent",
    borderGlow: "hsl(var(--warning) / 0.4)",
  },
};

interface Achievement {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  rarity: string;
  xp_reward: number;
  coin_reward: number;
}

interface AchievementGridProps {
  achievements: Achievement[];
  unlockedIds: Set<string>;
  getUnlockDate: (id: string) => string | undefined;
}

/** Etapa 174: a conquista apontada pela notificacao (?highlight=achievement:<id>) ganha realce. */
function ConquistaComDestaque({ achievement, isUnlocked, config, unlockDate, index }: {
  achievement: Achievement;
  isUnlocked: boolean;
  config: (typeof rarityConfig)[keyof typeof rarityConfig];
  unlockDate: string | undefined;
  index: number;
}) {
  const { realcado, atributos } = useRealceDeNotificacao("achievement", achievement.id);
  // O botao de compartilhar existia sem acao: so aparecia o icone e nada
  // acontecia no clique. Compartilha a conquista (share sheet no celular,
  // copia o link no desktop).
  const [compartilhada, setCompartilhada] = useState(false);
  const compartilhar = useCallback(async () => {
    const url = `${window.location.origin}/conquistas?highlight=achievement:${achievement.id}`;
    const texto = `Conquista desbloqueada no Task Gifts: ${achievement.name}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: texto, text: texto, url });
        return;
      }
    } catch (erro) {
      if (erro instanceof Error && erro.name === "AbortError") return;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error("sem clipboard");
      await navigator.clipboard.writeText(`${texto} — ${url}`);
      setCompartilhada(true);
      window.setTimeout(() => setCompartilhada(false), 2000);
      toast({ title: "Conquista copiada", description: "Cole em qualquer conversa." });
    } catch {
      toast({ title: "Não foi possível copiar a conquista", variant: "destructive" });
    }
  }, [achievement.id, achievement.name]);

  return (
    <div
      {...atributos}
      className={cn(
        "rounded-2xl transition-shadow",
        realcado && "ring-2 ring-primary ring-offset-2 ring-offset-background"
      )}
    >
          <motion.div
            key={achievement.id}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: index * 0.05, type: "spring", stiffness: 100 }}
            whileHover={{ y: -8, scale: 1.02 }}
            className="relative"
          >
            {/* Tactical Border Effect */}
            <div className="absolute -inset-[1px] bg-gradient-to-r from-primary/50 via-white/5 to-primary/50 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity blur-[1px]" />
            
            <Card className={cn(
              "relative h-full overflow-hidden border border-border bg-card transition-all duration-500 group",
              isUnlocked ? config.glow : "opacity-40 grayscale"
            )}>
              {/* Scanner/Shimmer Effect */}
              <motion.div 
                className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/5 to-transparent -skew-x-12 translate-x-[-100%]"
                animate={isUnlocked ? { x: ['100%', '-100%'] } : {}}
                transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
              />

              {/* Background Pattern */}
              <div className="absolute inset-0 opacity-[0.03] pointer-events-none" 
                   style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '16px 16px' }} />

              <CardContent className="p-6 relative z-10">
                <div className="flex items-start gap-5">
                  <div className="relative shrink-0">
                    {/* Icon Container with Tactical Frame */}
                    <div className="relative">
                      <div className="absolute -inset-1 bg-gradient-to-br from-white/10 to-transparent rounded-xl blur-[2px]" />
                      <motion.div
                        animate={isUnlocked ? { 
                          borderColor: [
                            'rgba(255,255,255,0.1)', 
                            config.borderGlow, 
                            'rgba(255,255,255,0.1)'
                          ]
                        } : {}}
                        transition={{ duration: 3, repeat: Infinity }}
                        className={cn(
                          "w-20 h-20 rounded-xl flex items-center justify-center text-4xl transition-all duration-500 border-2",
                          isUnlocked ? "bg-muted" : "bg-black/40 border-border"
                        )}
                      >
                        {isUnlocked ? (
                          <span className="drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]">{achievement.icon}</span>
                        ) : (
                          <Lock className="w-8 h-8 text-muted-foreground" />
                        )}
                      </motion.div>
                    </div>
                    
                    {isUnlocked && (
                      <motion.div 
                        initial={{ scale: 0, rotate: -45 }}
                        animate={{ scale: 1, rotate: 0 }}
                        className="absolute -top-2 -right-2 w-7 h-7 rounded-lg bg-primary flex items-center justify-center shadow-[0_0_15px_rgba(var(--primary),0.5)] border border-primary-foreground/20"
                      >
                        <CheckCircle2 className="w-4 h-4 text-foreground" />
                      </motion.div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <Badge className={cn(
                        "text-caption font-semibold tracking-[0.2em] uppercase py-0.5 px-2 rounded-sm border-none shadow-sm",
                        isUnlocked ? "bg-muted text-foreground" : "bg-slate-800 text-muted-foreground"
                      )}>
                        ID: {achievement.id.slice(0, 8)}
                      </Badge>
                      <Badge variant="outline" className={cn(
                        "text-caption font-semibold tracking-widest uppercase py-0.5 px-2 border",
                        config.color, config.borderColor, config.bgColor
                      )}>
                        {config.label}
                      </Badge>
                    </div>
                    
                    <h4 className="text-lg font-bold italic uppercase tracking-tighter text-foreground mb-1 group-hover:text-primary transition-colors flex items-center gap-2">
                      {achievement.name}
                      {isUnlocked && <Award className="w-4 h-4 text-primary" />}
                    </h4>
                    
                    <p className="text-caption text-muted-foreground font-medium leading-relaxed mb-4 line-clamp-2 uppercase tracking-wide">
                      {achievement.description}
                    </p>

                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded bg-primary/20 flex items-center justify-center border border-primary/30">
                          <Zap className="w-3 h-3 text-primary fill-primary" />
                        </div>
                        <span className="text-caption font-semibold text-foreground">+{achievement.xp_reward} <span className="text-muted-foreground">XP</span></span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded bg-warning/10 flex items-center justify-center border border-warning/40">
                          <Star className="w-3 h-3 text-warning-strong fill-warning" />
                        </div>
                        <span className="text-caption font-semibold text-foreground">+{achievement.coin_reward} <span className="text-muted-foreground">TOKENS</span></span>
                      </div>
                    </div>

                    {isUnlocked && unlockDate && (
                      <div className="mt-5 pt-4 border-t border-border flex items-center justify-between">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Layers className="w-3 h-3" />
                          <span className="text-caption font-bold uppercase tracking-[0.15em]">
                            ARQUIVO DESBLOQUEADO: {format(new Date(unlockDate), "dd.MM.yyyy", { locale: ptBR })}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={compartilhar}
                          aria-label={`Compartilhar a conquista ${achievement.name}`}
                          className="text-muted-foreground hover:text-foreground transition-colors p-1 hover:bg-muted rounded"
                        >
                          {compartilhada ? <CheckCircle2 className="w-3.5 h-3.5 text-primary" /> : <Share2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
    </div>
  );
}

export function AchievementGrid({ achievements, unlockedIds, getUnlockDate }: AchievementGridProps) {
  if (achievements.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        variant="no-results"
        title="Nenhuma conquista nesse filtro"
        description="Continue sua jornada para desbloquear novos arquivos."
      />
    );
  }

  const rarityOrder = { legendary: 0, epic: 1, rare: 2, common: 3 };
  const sorted = [...achievements].sort((a, b) => {
    const aUnlocked = unlockedIds.has(a.id);
    const bUnlocked = unlockedIds.has(b.id);
    if (aUnlocked !== bUnlocked) return aUnlocked ? -1 : 1;
    return (
      (rarityOrder[a.rarity as keyof typeof rarityOrder] || 4) -
      (rarityOrder[b.rarity as keyof typeof rarityOrder] || 4)
    );
  });

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <AnimatePresence>
        {sorted.map((achievement, index) => {
          const isUnlocked = unlockedIds.has(achievement.id);
          const config = rarityConfig[achievement.rarity as keyof typeof rarityConfig] || rarityConfig.common;
          const unlockDate = getUnlockDate(achievement.id);

          return (
            <ConquistaComDestaque
              key={achievement.id}
              achievement={achievement}
              isUnlocked={isUnlocked}
              config={config}
              unlockDate={unlockDate}
              index={index}
            />
          );
        })}
      </AnimatePresence>
    </div>
  );
}
