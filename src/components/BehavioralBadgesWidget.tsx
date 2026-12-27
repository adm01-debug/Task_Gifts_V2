import { useBehavioralBadges } from "@/hooks/useBehavioralBadges";
import { useUserAchievements } from "@/hooks/useAchievements";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Award, 
  MessageSquare, 
  CalendarCheck, 
  Heart, 
  Users, 
  Target, 
  BookOpen, 
  TrendingUp, 
  Share2, 
  Lightbulb,
  RefreshCw,
  Trophy,
  Sparkles,
  Lock,
  Zap,
  Star,
  Activity,
  GraduationCap,
  Sunrise,
  Moon,
  Crown,
  HandHeart,
  ShieldCheck
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  MessageSquare,
  CalendarCheck,
  Heart,
  Activity,
  Users,
  Target,
  Award,
  BookOpen,
  GraduationCap,
  Trophy,
  TrendingUp,
  Sparkles,
  Share2,
  Star,
  Sunrise,
  Moon,
  Lightbulb,
  Crown,
  HandHeart,
};

const categoryLabels: Record<string, string> = {
  feedback: "Feedback",
  engagement: "Engajamento",
  communication: "Comunicação",
  performance: "Performance",
  learning: "Aprendizado",
  development: "Desenvolvimento",
  social: "Social",
  lifestyle: "Estilo de Vida",
  mentorship: "Mentoria",
};

const RÓTULOS_DE_RARIDADE: Record<string, string> = {
  common: "Comum",
  rare: "Raro",
  epic: "Épico",
  legendary: "Lendário",
};

// Raridade com os tokens do tema (as cores cruas slate/cyan/indigo sumiam no
// tema claro e eram o motivo de supressao de lint). A ordem de raridade vai de
// neutro a ouro, passando pela cor primaria e pela de destaque.
const rarityColors: Record<string, string> = {
  common: "text-muted-foreground bg-muted border-border",
  rare: "text-info bg-info/10 border-info/30",
  epic: "text-primary bg-primary/10 border-primary/30",
  legendary: "text-gold bg-warning/10 border-warning/40",
};

export function BehavioralBadgesWidget() {
  const { 
    metrics, 
    isLoadingMetrics, 
    badgesByCategory, 
    triggerCheck, 
    isChecking,
    getNextBadges 
  } = useBehavioralBadges();
  
  const { data: userAchievements, isLoading: isLoadingAchievements } = useUserAchievements();

  const unlockedKeys = new Set(
    userAchievements?.map(ua => ua.achievement?.key).filter(Boolean) || []
  );

  const nextBadges = metrics ? getNextBadges(metrics) : [];

  if (isLoadingMetrics || isLoadingAchievements) {
    return (
      <Card className="border border-border bg-card shadow-lg">
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const categories = Object.keys(badgesByCategory);

  return (
    <Card className="border border-border bg-card shadow-lg relative overflow-hidden group">
      <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 blur-[80px] rounded-full -mr-32 -mt-32 pointer-events-none transition-all group-hover:bg-primary/10" />
      
      <CardHeader className="pb-4 relative z-10">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-caption font-semibold tracking-wider text-primary">Seu progresso</p>
            <CardTitle className="flex items-center gap-2 text-xl font-bold text-foreground">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Medalhas de comportamento
            </CardTitle>
          </div>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={triggerCheck}
            aria-label="Verificar selos novamente"
            disabled={isChecking}
            className="hover:bg-muted text-muted-foreground hover:text-foreground transition-all rounded-xl"
          >
            <RefreshCw className={cn("h-4 w-4", isChecking && "animate-spin")} />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="relative z-10">
        <Tabs defaultValue="progress" className="space-y-6">
          <TabsList className="flex w-full flex-wrap bg-muted border border-border p-1 rounded-xl h-auto min-h-11">
            <TabsTrigger
              value="progress"
              className="h-auto min-h-9 flex-1 basis-[calc(50%-0.125rem)] whitespace-normal leading-tight rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-semibold text-caption"
            >
              Objetivos imediatos
            </TabsTrigger>
            <TabsTrigger
              value="all"
              className="h-auto min-h-9 flex-1 basis-[calc(50%-0.125rem)] whitespace-normal leading-tight rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-semibold text-caption"
            >
              Conquistadas
            </TabsTrigger>
          </TabsList>

          <TabsContent value="progress" className="space-y-4 mt-0 focus-visible:outline-none">
            {nextBadges.length === 0 ? (
              <div className="text-center py-10 space-y-4">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto border border-primary/20">
                  <Trophy className="h-8 w-8 text-primary" />
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-foreground">Tudo concluído</p>
                  <p className="text-xs text-muted-foreground">Você conquistou todas as medalhas de comportamento.</p>
                </div>
              </div>
            ) : (
              <AnimatePresence mode="popLayout">
                {nextBadges.map(({ badge, progress, remaining }, index) => {
                  const IconComponent = iconMap[badge.icon] || Award;
                  return (
                    <motion.div
                      key={badge.key}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="p-4 rounded-xl border border-border bg-muted hover:bg-muted transition-all group/item"
                    >
                      <div className="flex items-start gap-4">
                        <div className={cn(
                          "p-3 rounded-lg border flex items-center justify-center transition-transform group-hover/item:scale-110",
                          rarityColors[badge.rarity]
                        )}>
                          <IconComponent className="h-5 w-5" />
                        </div>
                        <div className="flex-1 min-w-0 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                              <h5 className="font-semibold text-foreground tracking-wider truncate text-sm">                                {badge.name}
                              </h5>
                              <p className="text-caption text-muted-foreground font-bold tracking-wide line-clamp-1">
                                {badge.description}
                              </p>
                            </div>
                            <Badge variant="outline" className={cn(
                              "text-caption font-semibold tracking-wider py-0 px-2 border",
                              rarityColors[badge.rarity]
                            )}>
                              {RÓTULOS_DE_RARIDADE[badge.rarity] ?? badge.rarity}
                            </Badge>
                          </div>
                          
                          <div className="space-y-1.5">
                            <div className="flex justify-between items-end mb-1">
                              <span className="text-caption font-semibold text-primary tracking-wider">Progresso: {Math.round(progress)}%</span>
                              <span className="text-caption font-bold text-muted-foreground tracking-wider">{remaining} restantes</span>
                            </div>
                            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${progress}%` }}
                                className="h-full bg-primary"
                              />
                            </div>
                          </div>

                          <div className="flex gap-4 pt-1">
                            <div className="flex items-center gap-1.5">
                              <Zap className="h-3 w-3 text-primary" />
                              <span className="text-caption font-semibold text-foreground">+{badge.xpReward} XP</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Star className="h-3 w-3 text-warning-strong" />
                              <span className="text-caption font-semibold text-foreground">+{badge.coinReward} moedas</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </TabsContent>

          <TabsContent value="all" className="space-y-8 mt-0 focus-visible:outline-none">
            {categories.map(category => {
              const badges = badgesByCategory[category];
              return (
                <div key={category} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <h4 className="text-caption font-semibold text-muted-foreground tracking-wider">
                      {categoryLabels[category] || category}
                    </h4>
                    <Badge variant="secondary" className="bg-muted text-foreground text-caption font-semibold px-2 py-0.5 border border-border">
                      {badges.filter(b => unlockedKeys.has(b.key)).length}/{badges.length}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {badges.map(badge => {
                      const isUnlocked = unlockedKeys.has(badge.key);
                      const IconComponent = iconMap[badge.icon] || Award;
                      
                      return (
                        <motion.div
                          key={badge.key}
                          whileHover={{ y: isUnlocked ? -4 : 0 }}
                          className={cn(
                            "p-4 rounded-xl border text-center relative transition-all duration-300",
                            isUnlocked 
                              ? cn(rarityColors[badge.rarity], "bg-muted") 
                              : "bg-black/40 border-border opacity-40"
                          )}
                        >
                          {!isUnlocked && (
                            <div className="absolute top-2 right-2">
                              <Lock className="h-3 w-3 text-muted-foreground" />
                            </div>
                          )}
                          <div className={cn(
                            "w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-3 border",
                            isUnlocked ? "bg-muted border-border" : "bg-black/20 border-border"
                          )}>
                            <IconComponent className={cn("h-6 w-6", !isUnlocked && 'opacity-30')} />
                          </div>
                          <p className="text-caption font-semibold tracking-wider text-foreground truncate px-1">                            {badge.name}
                          </p>
                          {isUnlocked && (
                            <div className="flex items-center justify-center gap-1 mt-2">
                              <Zap className="h-2.5 w-2.5 text-primary" />
                              <span className="text-caption font-semibold text-primary">+{badge.xpReward} XP</span>
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

