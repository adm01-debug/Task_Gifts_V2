import { useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { formatDistanceToNow, subDays, startOfDay, endOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { formatDate } from "@/lib/format";
 import {
   Activity,
    Calendar,
   Filter,
   Zap,
   Trophy,
   Star,
   Gift,
   Flame,
   CheckCircle,
   SearchX,
 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import { PageShell } from "@/components/navigation";
import { SEOHead } from "@/components/SEOHead";
import { useSEO } from "@/hooks/useSEO";
import { useSocialFeed } from "@/hooks/useSocialFeed";
import { useCommentsCounts } from "@/hooks/useActivityComments";
import { useActivityReactions } from "@/hooks/useActivityReactions";
import { ActivityComments } from "@/components/ActivityComments";
import { ActivityReactions } from "@/components/ActivityReactions";
import { cn } from "@/lib/utils";
import { useDestaqueDaUrl, useRealceDeNotificacao } from "@/hooks/useDestaqueDeNotificacao";
import type { FeedActivity } from "@/services/socialFeedService";
import { useAuth } from "@/hooks/useAuth";
import { EmptyState } from "@/components/ui/empty-state";
import {
  FeedFilters,
  activityTypeConfig,
  periodConfig,
  type ActivityType,
  type PeriodType,
} from "@/components/social/FeedFilters";
import { FeedStatsBar } from "@/components/social/FeedStatsBar";
import { PageContainer } from "@/components/navigation/PageContainer";
import { ErrorState } from "@/components/ui/error-state";

export default function SocialFeedPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { activities, isLoading, isError, refetch } = useSocialFeed(100);
  // Sem aviso de "item indisponivel": a RLS esconde o registro do remetente do
  // destinatario comum, entao a ausencia nao prova que o kudos sumiu.
  useDestaqueDaUrl(isLoading || isError, false);
  const [comentariosAbertos, setComentariosAbertos] = useState<string | null>(null);
  const seoData = useSEO();
  
  // Filters
  const [activityType, setActivityType] = useState<ActivityType>("all");
  const [period, setPeriod] = useState<PeriodType>("week");
  const [customDateRange, setCustomDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: undefined,
    to: undefined,
  });

  // Etapa 93: as acoes do item do feed passam a usar o backend que ja existe
  // (`activity_reactions` e `activity_comments`) em vez de sumirem no hover.
  const activityIds = useMemo(() => activities.map((a) => a.id), [activities]);
  const { data: comentariosPorAtividade = {} } = useCommentsCounts(activityIds);
  const { reactions: reacoesPorAtividade } = useActivityReactions(activityIds);

  const alternarComentarios = useCallback((id: string) => {
    setComentariosAbertos((atual) => (atual === id ? null : id));
  }, []);

  // Filter activities - memoized
  const filteredActivities = useMemo(() => {
    return activities.filter((activity) => {
      // Type filter
      if (activityType !== "all" && activity.type !== activityType) {
        return false;
      }

      // Period filter
      const activityDate = new Date(activity.createdAt);
      const now = new Date();

      if (period === "today") {
        const todayStart = startOfDay(now);
        const todayEnd = endOfDay(now);
        if (activityDate < todayStart || activityDate > todayEnd) return false;
      } else if (period === "week") {
        const weekAgo = subDays(now, 7);
        if (activityDate < weekAgo) return false;
      } else if (period === "month") {
        const monthAgo = subDays(now, 30);
        if (activityDate < monthAgo) return false;
      } else if (period === "custom" && customDateRange.from) {
        const from = startOfDay(customDateRange.from);
        const to = customDateRange.to ? endOfDay(customDateRange.to) : endOfDay(now);
        if (activityDate < from || activityDate > to) return false;
      }

      return true;
    });
  }, [activities, activityType, period, customDateRange]);

  // Stats - memoized
  const stats = useMemo(() => ({
    total: filteredActivities.length,
    xpGained: filteredActivities.filter((a) => a.type === "xp_gained").length,
    levelUps: filteredActivities.filter((a) => a.type === "level_up").length,
    kudos: filteredActivities.filter((a) => a.type === "kudos_given" || a.type === "kudos_received").length,
    quests: filteredActivities.filter((a) => a.type === "quest_completed").length,
  }), [filteredActivities]);

   // Redirect to auth if not logged in
   if (!authLoading && !user) {
     navigate("/auth");
     return null;
   }

   return (
     <PageShell margemPropria title="Feed social" subtitle="Acompanhe o progresso de todos" icon={<Activity className="h-6 w-6" />}>
       <SEOHead {...seoData} />
       <PageContainer className="p-4 md:p-6 space-y-4 pb-24">
        <FeedFilters
          activityType={activityType}
          setActivityType={setActivityType}
          period={period}
          setPeriod={setPeriod}
          customDateRange={customDateRange}
          setCustomDateRange={setCustomDateRange}
          filteredCount={filteredActivities.length}
          onRefresh={() => refetch()}
          isRefreshing={isLoading}
        />

        {/* Stats */}
        <FeedStatsBar stats={stats} />

        {/* Feed */}
        <section aria-label="Atividades do time">
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex items-start gap-3">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-1/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : isError ? (
              <ErrorState
                compact
                title="Não foi possível carregar o feed"
                description="Verifique a conexão e tente de novo."
                onRetry={() => void refetch()}
              />
            ) : filteredActivities.length === 0 ? (
               <EmptyState 
                 icon={SearchX}
                 variant="no-results"
                 title="Nenhuma atividade nesse filtro"
                 description="Ajuste os filtros ou selecione outro período para ver mais resultados do time."
                 action={{ label: "Limpar filtros", onClick: () => { setActivityType("all"); setPeriod("all"); } }}
               />
            ) : (
              <div className="space-y-1">
                <AnimatePresence mode="popLayout">
                  {filteredActivities.map((activity, index) => (
                    <ItemDoFeed key={activity.id} activity={activity} index={index}>
                      {/* Timeline connector */}
                      {index < filteredActivities.length - 1 && (
                        <div className="absolute left-5 top-12 bottom-0 w-0.5 bg-gradient-to-b from-border to-transparent" />
                      )}

                      <div className="flex items-start gap-3 py-3 px-2 -mx-2 rounded-lg hover:bg-muted/50 transition-colors">
                        {/* Avatar */}
                        <div className="relative shrink-0">
                          <Avatar className="h-10 w-10 border-2 border-background shadow-md">
                            <AvatarImage src={activity.avatarUrl || undefined} />
                            <AvatarFallback className="bg-gradient-to-br from-primary/20 to-primary/10 text-primary font-semibold">
                              {activity.userName.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <motion.div
                            className="absolute -bottom-1 -right-1 text-base bg-background rounded-full p-0.5 shadow-sm"
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: 0.1, type: "spring" }}
                          >
                             {activity.icon}
                          </motion.div>
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm leading-relaxed">
                            <span className={cn("font-medium", activity.color)}>
                              {activity.userName}
                            </span>{" "}
                            <span className="text-muted-foreground">
                              {activity.message.replace(activity.userName, "").trim()}
                            </span>
                          </p>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(activity.createdAt), {
                                addSuffix: true,
                                locale: ptBR,
                              })}
                            </span>

                          </div>

                          {/* Reacoes persistidas (antes eram botoes sem acao) */}
                          <div className="mt-2">
                            <ActivityReactions
                              activityId={activity.id}
                              reactions={reacoesPorAtividade[activity.id] || []}
                            />
                          </div>

                          {/* Comentarios da atividade */}
                          <ActivityComments
                            activityId={activity.id}
                            isOpen={comentariosAbertos === activity.id}
                            onToggle={() => alternarComentarios(activity.id)}
                            commentCount={comentariosPorAtividade[activity.id] || 0}
                          />
                        </div>

                        {/* XP badge */}
                        {typeof activity.metadata?.xp_amount === "number" && (
                          <Badge
                            variant="outline"
                            className="shrink-0 text-warning-strong border-warning/40 bg-warning/10"
                          >
                            +{activity.metadata.xp_amount} XP
                          </Badge>
                        )}
                      </div>
                    </ItemDoFeed>
                  ))}
                </AnimatePresence>
              </div>
            )}
        </section>
       </PageContainer>
     </PageShell>
   );
 }

/** Etapa 174: o item do feed apontado por ?highlight=kudos:<id> ganha realce. */
function ItemDoFeed({ activity, index, children }: { activity: Pick<FeedActivity, "type" | "entityId">; index: number; children: React.ReactNode }) {
  // O aviso aponta o id do kudos, nao o do registro de auditoria.
  const { realcado, atributos } = useRealceDeNotificacao("kudos", [
    activity.type === "kudos_received" ? activity.entityId ?? undefined : undefined,
  ]);
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.5) }}
      data-destaque={atributos["data-destaque"]}
      className={cn("group relative rounded-lg transition-shadow", realcado && "ring-2 ring-primary ring-offset-2 ring-offset-background")}
    >
      {children}
    </motion.div>
  );
}
