import { motion } from "framer-motion";
import { Zap, TrendingUp, Target, Trophy, Heart, Flame, Star, ChevronRight, Activity, Shield, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuditLogsByUser } from "@/hooks/useAudit";
import { useRBAC } from "@/hooks/useRBAC";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

const activityConfig: Record<string, { icon: React.ElementType; color: string; label: string; glow: string }> = {
  xp_gained: { icon: Zap, color: "success", label: "Energia sincronizada", glow: "shadow-success/20" },
  level_up: { icon: TrendingUp, color: "primary", label: "Promoção de patente", glow: "shadow-primary/20" },
  quest_completed: { icon: Target, color: "secondary", label: "Operação concluída", glow: "shadow-secondary/20" },
  achievement_unlocked: { icon: Trophy, color: "warning", label: "Conquista desbloqueada", glow: "shadow-warning/20" },
  kudos_received: { icon: Heart, color: "accent", label: "Elogio tático recebido", glow: "shadow-accent/20" },
  kudos_given: { icon: Heart, color: "primary", label: "Reconhecimento de campo", glow: "shadow-primary/20" },
  streak_updated: { icon: Flame, color: "primary", label: "Constância operacional", glow: "shadow-primary/20" },
  coins_earned: { icon: Star, color: "warning", label: "Créditos adquiridos", glow: "shadow-warning/20" },
  coins_spent: { icon: Star, color: "muted", label: "Suprimentos adquiridos", glow: "shadow-slate/20" },
};

const colorClasses: Record<string, string> = {
  success: "bg-success/20 text-success border-success/30",
  primary: "bg-primary/20 text-primary border-primary/30",
  secondary: "bg-secondary/20 text-secondary border-secondary/30",
  warning: "bg-warning/20 text-warning-strong border-warning/30",
  accent: "bg-accent/20 text-accent border-accent/30",
  muted: "bg-slate-500/20 text-slate-400 border-slate-500/30",
};

export function ProfileActivityTimeline({ userId }: { userId?: string }) {
  // Antes buscava os 10 eventos mais recentes do sistema inteiro e filtrava
  // pelo usuário aqui: o log de atividade quase sempre aparecia vazio.
  const { data: userLogs = [], isLoading } = useAuditLogsByUser(userId ?? "", 20);
  const { isAdmin } = useRBAC();
  const navigate = useNavigate();

  const ContentWrapper = ({ children, title }: { children: React.ReactNode, title: string }) => (
    <motion.div 
      initial={{ opacity: 0, y: 20 }} 
      animate={{ opacity: 1, y: 0 }} 
<<<<<<< HEAD
      className="bg-card/30 backdrop-blur-2xl rounded-3xl border border-white/5 overflow-hidden shadow-lg relative group"    >
=======
      className="bg-card/30 backdrop-blur-2xl rounded-3xl border border-white/5 overflow-hidden shadow-lg relative group"
    >
>>>>>>> 9e610d7c (feat(design): E076 - camadas de sobreposicao com nome)
      {/* Decorative Grid Background */}
      <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))] opacity-[0.02] pointer-events-none" />
      
      <div className="px-8 py-6 border-b border-white/5 flex items-center justify-between relative z-10">
        <div className="flex flex-col">
          <h3 className="text-xl font-bold italic uppercase tracking-tight flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary animate-pulse" />
            {title}
          </h3>
          <p className="text-caption font-semibold uppercase tracking-[0.2em] text-muted-foreground">Log de operações em tempo real</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-caption font-semibold uppercase tracking-wider bg-white/5 border-white/10 px-3 py-1">Histórico de elite</Badge>
          <div className="w-2 h-2 rounded-full bg-success/10 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
        </div>
      </div>
      <div className="p-8 relative z-10">
        {children}
      </div>
    </motion.div>
  );

  if (isLoading) {
    return (
      <ContentWrapper title="Atividade recente">
        <div className="space-y-8 relative z-10">
          <div className="absolute left-[27px] top-2 bottom-2 w-px bg-white/5 z-0" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-start gap-6 relative z-10">
<<<<<<< HEAD
              <Skeleton variant="glow" shape="card" className="w-14 h-14 rounded-2xl bg-black/40 border border-white/5" />              <div className="flex-1 pt-1 space-y-3">
=======
              <Skeleton variant="glow" shape="card" className="w-14 h-14 rounded-2xl bg-black/40 border border-white/5" />
              <div className="flex-1 pt-1 space-y-3">
>>>>>>> 9e610d7c (feat(design): E076 - camadas de sobreposicao com nome)
                <div className="flex justify-between items-center">
                  <Skeleton variant="shimmer" className="h-4 w-48 rounded-lg" />
                  <Skeleton variant="shimmer" className="h-6 w-20 rounded-full bg-black/40" />
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton variant="shimmer" className="h-3 w-3 rounded-full" />
                  <Skeleton variant="shimmer" className="h-3 w-32 rounded-full opacity-40" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </ContentWrapper>
    );
  }

  if (userLogs.length === 0) {
    return (
      <ContentWrapper title="Atividade recente">
        <div className="text-center py-12 relative">
          <div className="w-20 h-20 rounded-full bg-muted/10 flex items-center justify-center mx-auto mb-6 border border-white/5">
            <Shield className="w-10 h-10 text-muted-foreground" />
          </div>
          <h4 className="font-bold italic uppercase text-muted-foreground text-lg mb-2">Sem registros detectados</h4>
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider max-w-xs mx-auto leading-relaxed">
            Inicie operações táticas para popular seu log de atividade de elite.
          </p>
        </div>
      </ContentWrapper>
    );
  }

  return (
    <ContentWrapper title="Atividade recente">
      <div className="space-y-8 relative">
        {/* Timeline Connector Line */}
        <div className="absolute left-[27px] top-2 bottom-2 w-px bg-gradient-to-b from-primary/20 via-border to-transparent z-0" />
        
        {userLogs.slice(0, 6).map((log, i) => {
          const config = activityConfig[log.action] || { icon: Target, color: "muted", label: log.action.replace(/_/g, ' '), glow: "" };
          const Icon = config.icon;
          const metadata = log.metadata as { xp_amount?: number } | null;
          const newData = log.new_data as { xp_amount?: number } | null;
          const xpAmount = metadata?.xp_amount || newData?.xp_amount || 0;
          let activityText = config.label;
          if (log.entity_type && log.entity_type !== 'profile' && log.entity_type !== 'activity') {
            activityText += ` - ${log.entity_type.toUpperCase()}`;
          }

          return (
            <motion.div 
              key={log.id} 
              initial={{ opacity: 0, x: -30 }} 
              animate={{ opacity: 1, x: 0 }} 
              transition={{ delay: i * 0.1 }} 
              className="flex items-start gap-6 group relative z-10"
            >
              <div className={cn(
<<<<<<< HEAD
                "w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg border-2 transition-all duration-500 group-hover:scale-110 group-hover:rotate-6",                colorClasses[config.color] || colorClasses.muted,
=======
                "w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg border-2 transition-all duration-500 group-hover:scale-110 group-hover:rotate-6",
                colorClasses[config.color] || colorClasses.muted,
>>>>>>> 9e610d7c (feat(design): E076 - camadas de sobreposicao com nome)
                config.glow
              )}>
                <Icon className="w-7 h-7" />
              </div>
              
              <div className="flex-1 pt-1">
                <div className="flex items-center justify-between gap-4 mb-1">
                  <p className="font-semibold italic uppercase text-sm tracking-tight group-hover:text-primary transition-colors duration-300">
                    {activityText}
                  </p>
                  {xpAmount > 0 && (
                    <motion.div
                      whileHover={{ scale: 1.1 }}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-success/10 text-success border border-success/40 font-semibold italic text-caption tracking-wide"
                    >
                      <Zap className="w-3 h-3 fill-current" />
                      +{xpAmount} XP
                    </motion.div>
                  )}
                </div>
                
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  <p className="text-caption font-semibold uppercase tracking-wider">
                    {formatDistanceToNow(new Date(log.created_at), { addSuffix: true, locale: ptBR })}
                  </p>
                </div>
              </div>

              {/* Hover Glow Effect */}
              <div className="absolute inset-0 bg-primary/0 group-hover:bg-primary/5 transition-colors duration-500 rounded-2xl -m-2 pointer-events-none" />
            </motion.div>
          );
        })}
      </div>
      
      {isAdmin && userId ? (
        <motion.button
          whileHover={{ x: 5 }}
          onClick={() => navigate(`/audit?usuario=${encodeURIComponent(userId)}`)}
          className="mt-8 flex items-center gap-2 text-caption font-semibold uppercase tracking-[0.3em] text-muted-foreground hover:text-primary transition-colors duration-300 group"
        >
          Expandir log completo
          <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
        </motion.button>
      ) : null}
    </ContentWrapper>
  );
}
