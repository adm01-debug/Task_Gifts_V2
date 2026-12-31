import { motion } from "framer-motion";
import { Trophy, Star, Sparkles, Flame } from "lucide-react";
import { PageShell } from "@/components/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAllAchievements, useUserAchievements } from "@/hooks/useAchievements";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { BehavioralBadgesWidget } from "@/components/BehavioralBadgesWidget";
import { PageWrapper } from "@/components/PageWrapper";
import { LARGURAS_DA_PAGINA } from "@/lib/larguraDaPagina";
import { cn } from "@/lib/utils";
import { SEOHead } from "@/components/SEOHead";
import { useSEO } from "@/hooks/useSEO";
import { AchievementGrid } from "@/components/achievements/AchievementGrid";
import { ColecaoDeSelos } from "@/components/gamification/ColecaoDeSelos";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useDestaqueDaUrl } from "@/hooks/useDestaqueDeNotificacao";
import { formatNumber } from "@/lib/format";

const rarityConfig: Record<string, { 
  label: string; 
  color: string; 
  bgColor: string; 
  borderColor: string; 
  glow: string; 
  gradient: string 
}> = {
  common: {
    label: "Iniciante",
    color: "text-muted-foreground",
    bgColor: "bg-slate-500/10",
    borderColor: "border-slate-500/30",
    glow: "shadow-slate-500/10",
    gradient: "from-slate-500/20 to-transparent",
  },
  rare: {
    label: "Veterano",
    color: "text-cyan-400",
    bgColor: "bg-cyan-500/10",
    borderColor: "border-cyan-500/30",
    glow: "shadow-cyan-500/30 shadow-[0_0_20px_rgba(34,211,238,0.3)]",
    gradient: "from-cyan-500/20 to-transparent",
  },
  epic: {
    label: "Elite",
    color: "text-indigo-400",
    bgColor: "bg-indigo-500/10",
    borderColor: "border-indigo-500/30",
    glow: "shadow-indigo-500/40 shadow-[0_0_30px_rgba(99,102,241,0.4)]",
    gradient: "from-indigo-500/20 to-transparent",
  },
  legendary: {
    label: "Lenda",
    color: "text-warning-strong",
    bgColor: "bg-warning/10",
    borderColor: "border-warning/40",
    glow: "shadow-glow-secondary shadow-[0_0_40px_hsl(var(--warning)/0.5)]",
    gradient: "from-warning/10 to-transparent",
  },
};

const categoryConfig: Record<string, { label: string; icon: React.ReactNode }> = {
  combo: { label: "Performance", icon: <Flame className="w-4 h-4" /> },
  general: { label: "Missões", icon: <Star className="w-4 h-4" /> },
  training: { label: "Habilidades", icon: <Sparkles className="w-4 h-4" /> },
};

export default function Achievements() {
  const seoConfig = useSEO();
  const { data: allAchievements, isLoading: loadingAll, isError: erroTodas, refetch: refazerTodas } = useAllAchievements();
  const { data: userAchievements, isLoading: loadingUser, isError: erroMinhas, refetch: refazerMinhas } = useUserAchievements();

  const isLoading = loadingAll || loadingUser;
  const erroAoCarregar = erroTodas || erroMinhas;

  const unlockedIds = new Set(userAchievements?.map((ua) => ua.achievement_id) || []);
  const unlockedCount = unlockedIds.size;
  const totalCount = allAchievements?.length || 0;
  const progressPercent = totalCount > 0 ? (unlockedCount / totalCount) * 100 : 0;

  const categories = [...new Set(allAchievements?.map((a) => a.category) || [])];

  useDestaqueDaUrl(isLoading || erroAoCarregar);

  const getUnlockDate = (achievementId: string) => {
    const ua = userAchievements?.find((u) => u.achievement_id === achievementId);
    return ua?.unlocked_at;
  };

  return (
    <PageShell
      margemPropria
      title="Conquistas" 
      subtitle="Veja o que você já desbloqueou e o que falta"
      icon={<Trophy className="w-6 h-6 text-primary" />}
      backFallback="/"
    >
      <PageWrapper pageName="Conquistas" className={cn("mx-auto w-full px-4 pb-24", LARGURAS_DA_PAGINA.padrao)}>
        <SEOHead title={seoConfig.title} description={seoConfig.description} keywords={seoConfig.keywords} />
        
        {isLoading ? (
          <div className="space-y-6 pt-6">
            <Skeleton className="h-48 w-full rounded-2xl" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-40 rounded-2xl" />
              ))}
            </div>
          </div>
        ) : erroAoCarregar ? (
          <div className="pt-6">
            <ErrorState
              compact
              title="Não foi possível carregar as conquistas"
              description="Verifique a conexão e tente de novo."
              onRetry={() => {
                void refazerTodas();
                void refazerMinhas();
              }}
            />
          </div>
        ) : (
          <div className="space-y-8 pt-6">
            {/* Tactical Progress Overview */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card className="relative overflow-hidden border border-border bg-card shadow-lg">
                {/* Background decorative elements */}
                <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 blur-[120px] rounded-full -mr-32 -mt-32 pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-64 h-64 bg-primary/5 blur-[100px] rounded-full -ml-20 -mb-20 pointer-events-none" />
                
                <CardContent className="relative p-4 md:p-6">
                  <div className="flex flex-col items-center justify-between gap-6 lg:flex-row">
                    <div className="text-center lg:text-left space-y-4">
                      <div className="space-y-1">
                        <p className="text-caption font-semibold tracking-wider text-primary">
                          Seu progresso
                        </p>
                        <h3 className="flex items-baseline gap-2 text-metrica text-foreground">
                          {unlockedCount}
                          <span className="text-bloco font-normal text-muted-foreground">/ {totalCount}</span>
                        </h3>
                      </div>
                      <p className="text-sm text-muted-foreground font-medium">conquistas desbloqueadas</p>
                      
                      <div className="flex flex-wrap gap-2 pt-2 justify-center lg:justify-start">
                        <Badge variant="outline" className="bg-muted border-border text-foreground font-semibold tracking-wider text-caption py-1 px-3">
                          Você completou {formatNumber(progressPercent, 1)}%
                        </Badge>
                      </div>
                    </div>

                    {/* Tactical Circular Progress */}
                    <div className="relative flex h-24 w-24 items-center justify-center">
                      <div className="absolute inset-0 rounded-full bg-primary/5 blur-2xl" />
                      <svg viewBox="0 0 192 192" aria-hidden className="h-full w-full -rotate-90 transform">
                        <circle cx="96" cy="96" r="86" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-muted-foreground" />
                        <motion.circle
                          cx="96" cy="96" r="86" stroke="currentColor" strokeWidth="6" fill="transparent" strokeDasharray={540.35}
                          initial={{ strokeDashoffset: 540.35 }}
                          animate={{ strokeDashoffset: 540.35 - (540.35 * progressPercent) / 100 }}
                          transition={{ duration: 2, ease: "circOut" }}
                          className="text-primary"
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-bloco font-semibold tabular-nums text-foreground">
                          {progressPercent.toFixed(0)}%
                        </span>
                      </div>
                    </div>

                    {/* Rarity breakdown */}
                    <div className="grid grid-cols-2 gap-3 w-full lg:w-auto">
                      {(["common", "rare", "epic", "legendary"] as const).map((rarity) => {
                        const config = rarityConfig[rarity];
                        const total = allAchievements?.filter((a) => a.rarity === rarity).length || 0;
                        const unlocked = allAchievements?.filter((a) => a.rarity === rarity && unlockedIds.has(a.id)).length || 0;
                        const percent = total > 0 ? (unlocked / total) * 100 : 0;
                        return (
                          <div key={rarity} className="min-w-[120px] p-4 rounded-xl border border-border bg-muted space-y-3">
                            <div className="flex justify-between items-center">
                              <span className={cn("text-caption font-semibold tracking-wider", config.color)}>{config.label}</span>
                              <span className="text-caption font-semibold text-foreground">{unlocked}/{total}</span>
                            </div>
                            <div className="w-full h-1 bg-muted rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }} 
                                animate={{ width: `${percent}%` }} 
                                className={cn("h-full", config.color.replace('text-', 'bg-'))} 
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Behavioral Badges Widget */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <BehavioralBadgesWidget />
            </motion.div>

            {/* Tactical Tabs Navigation */}
            <Tabs defaultValue="all" className="space-y-8">
              <div className="flex items-center justify-between border-b border-border pb-4 overflow-x-auto no-scrollbar">
                <TabsList className="bg-transparent h-auto p-0 flex gap-6">
                  <TabsTrigger 
                    value="all" 
                    className="data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none border-b-2 border-transparent data-[state=active]:border-primary rounded-none px-0 pb-4 h-auto text-xs font-semibold tracking-wider"
                  >
                    Todas
                  </TabsTrigger>
                  {categories.map((cat) => (
                    <TabsTrigger 
                      key={cat} 
                      value={cat} 
                      className="data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none border-b-2 border-transparent data-[state=active]:border-primary rounded-none px-0 pb-4 h-auto text-xs font-semibold tracking-wider flex items-center gap-2"
                    >
                      {categoryConfig[cat]?.icon}
                      {categoryConfig[cat]?.label || cat}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>

              <TabsContent value="all" className="mt-0 focus-visible:outline-none">
                <AchievementGrid
                  achievements={allAchievements || []}
                  unlockedIds={unlockedIds}
                  getUnlockDate={getUnlockDate}
                />
              </TabsContent>

              {categories.map((cat) => (
                <TabsContent key={cat} value={cat} className="mt-0 focus-visible:outline-none">
                  <AchievementGrid
                    achievements={allAchievements?.filter((a) => a.category === cat) || []}
                    unlockedIds={unlockedIds}
                    getUnlockDate={getUnlockDate}
                  />
                </TabsContent>
              ))}
            </Tabs>

            {/* Selos e titulos cadastrados pelo administrador. As tabelas
                custom_badges/custom_titles existiam so com tela de admin:
                quem recebia o selo nao via nada. */}
            <Accordion type="single" collapsible className="mt-4">
              <AccordionItem value="selos-e-titulos">
                <AccordionTrigger className="text-sm font-semibold tracking-wider">
                  Selos e títulos
                </AccordionTrigger>
                <AccordionContent>
                  <ColecaoDeSelos />
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        )}
      </PageWrapper>
    </PageShell>
  );
}
