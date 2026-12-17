import { useEffect, useRef, useMemo, useCallback, memo, useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLeagues } from "@/hooks/useLeagues";
import { useSoundEffects } from "@/hooks/useSoundEffects";
import { Trophy, TrendingUp, TrendingDown, Minus, Crown, Zap, Timer, ChevronRight, Star } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { tempoAteFimDaSemana } from "@/lib/semanaLiga";
import { formatNumber } from "@/lib/format";
import { AnimatedNumber } from "@/components/ui/micro-interactions";

interface LeaderboardUser {
  user_id: string;
  weekly_xp: number;
  profile?: {
    display_name?: string;
    avatar_url?: string;
  };
}

export const LeagueCard = memo(function LeagueCard() {
  const { leagues, myLeague, leaderboard, isLoading } = useLeagues();
  const { playAchievementSound, playLevelUpSound } = useSoundEffects();
  const previousPositionRef = useRef<number | null>(null);

  // O prazo do ciclo vem de `week_start` (segunda 00:00 em São Paulo) e o
  // contador anda sozinho: o card fica aberto no dashboard por horas.
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setAgora(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const tempoCiclo = useMemo(
    () => tempoAteFimDaSemana(myLeague?.week_start, agora),
    [myLeague?.week_start, agora],
  );

  const currentLeague = useMemo(() => {
    if (!myLeague) return null;
    return leagues.find(l => l.id === myLeague.league_id);
  }, [leagues, myLeague]);
  
  const userPosition = useMemo(() => {
    if (!myLeague) return null;
    const index = leaderboard.findIndex(u => u.user_id === myLeague.user_id);
    return index === -1 ? null : index + 1;
  }, [leaderboard, myLeague]);

  // `??` e não `||`: 0 é valor válido e significa "esta liga não promove /
  // não rebaixa". Bronze tem demotion_slots 0 e Mestre, promotion_slots 0.
  const promotionSlots = currentLeague?.promotion_slots ?? 0;
  const demotionSlots = currentLeague?.demotion_slots ?? 0;
  const promotionZone = promotionSlots;
  const demotionZone = demotionSlots > 0 ? leaderboard.length - demotionSlots : Infinity;

  const getPositionStyle = useCallback((position: number) => {
    if (position <= promotionZone) return "text-success bg-success/10";
    if (position > demotionZone) return "text-destructive bg-destructive/10";
    return "text-muted-foreground bg-muted";
  }, [promotionZone, demotionZone]);

  const getPositionIcon = useCallback((position: number | null) => {
    if (position === null) return <Minus className="h-4 w-4 text-muted-foreground" />;
    if (position === 1) return <Crown className="h-4 w-4 text-warning-strong" />;
    if (position <= promotionZone) return <TrendingUp className="h-4 w-4 text-success" />;
    if (position > demotionZone) return <TrendingDown className="h-4 w-4 text-destructive" />;
    return <Minus className="h-4 w-4 text-muted-foreground" />;
  }, [promotionZone, demotionZone]);

  useEffect(() => {
    if (!myLeague || leaderboard.length === 0) return;
    
    const currentPosition = leaderboard.findIndex(u => u.user_id === myLeague.user_id) + 1;
    
    if (previousPositionRef.current !== null && currentPosition > 0) {
      const previousPosition = previousPositionRef.current;
      const currentLeagueData = leagues.find(l => l.id === myLeague.league_id);
      const promotionSlots = currentLeagueData?.promotion_slots ?? 0;
      
      if (currentPosition < previousPosition) {
        if (currentPosition <= promotionSlots && previousPosition > promotionSlots) {
          playLevelUpSound();
        } else {
          playAchievementSound();
        }
      }
      if (currentPosition === 1 && previousPosition !== 1) {
        playLevelUpSound();
      }
    }
    
    previousPositionRef.current = currentPosition;
  }, [leaderboard, myLeague, leagues, playAchievementSound, playLevelUpSound]);

  if (isLoading) {
    return (
      <Card variant="ultra" className="overflow-hidden relative bg-gradient-to-br from-card/80 via-card/50 to-primary/10 border-border ring-1 ring-border shadow-2xl">
        <CardHeader className="pb-4 relative z-10">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <Skeleton variant="glow" shape="card" className="w-16 h-16 rounded-2xl" />
              <div className="space-y-2">
                <Skeleton variant="shimmer" className="h-3 w-24" />
                <Skeleton variant="shimmer" className="h-6 w-48" />
                <Skeleton variant="shimmer" className="h-2 w-32" />
              </div>
            </div>
            <Skeleton variant="subtle" shape="pill" className="h-8 w-24" />
          </div>
          <div className="flex items-center justify-between px-4 py-6 relative bg-muted/60 rounded-2xl border border-border">
            {[1, 2, 3, 4, 5].map(i => (
              <Skeleton key={i} variant="shimmer" shape="card" className="w-10 h-10 rounded-xl" />
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <Skeleton variant="glow" className="h-20 rounded-3xl" />
            <Skeleton variant="glow" className="h-20 rounded-3xl" />
          </div>
          <div className="space-y-3 p-4 bg-black/20 rounded-[2.5rem]">
            <Skeleton variant="shimmer" className="h-4 w-1/2 mb-4" />
            {[1, 2, 3].map(i => (
              <div key={i} className="flex items-center gap-4 p-4">
                <Skeleton variant="shimmer" className="w-8 h-4" />
                <Skeleton variant="shimmer" shape="circle" className="h-11 w-11" />
                <Skeleton variant="shimmer" className="h-4 flex-1" />
                <Skeleton variant="shimmer" className="h-4 w-12" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!myLeague) {
    return (
      <Card className="border-none bg-card/50 backdrop-blur-xl ring-1 ring-border">
        <CardContent className="p-12 text-center">
          <div className="w-20 h-20 rounded-full bg-muted/20 flex items-center justify-center mx-auto mb-6">
            <Trophy className="h-10 w-10 text-muted-foreground opacity-50" />
          </div>
          <h3 className="text-xl font-black uppercase tracking-tight mb-2">Sem divisão</h3>
          <p className="text-muted-foreground text-sm max-w-xs mx-auto">
            A jornada competitiva espera por você. Complete sua primeira atividade para entrar no ranking mundial.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="ultra" className="overflow-hidden relative bg-gradient-to-br from-card/80 via-card/50 to-primary/10 border-border ring-1 ring-border shadow-2xl">
      {/* Scanning Line Animation */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <motion.div 
          className="w-full h-[2px] bg-primary/20 shadow-[0_0_20px_rgba(var(--primary-rgb),0.5)]"
          animate={{ top: ['0%', '100%', '0%'] }}
          transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
          style={{ position: 'absolute' }}
        />
      </div>

      <div 
        className="absolute -top-32 -right-32 w-80 h-80 blur-[120px] opacity-20 pointer-events-none rounded-full"
        style={{ backgroundColor: currentLeague?.color || 'var(--primary)' }}
      />
      
      <CardHeader className="pb-4 relative z-10">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <motion.div 
              whileHover={{ scale: 1.1, rotate: 5 }}
              className="w-16 h-16 rounded-2xl flex items-center justify-center text-4xl shadow-glow ring-2 ring-border"
              style={{ backgroundColor: `${currentLeague?.color}30`, border: `2px solid ${currentLeague?.color}60` }}
            >
              {currentLeague?.icon}
            </motion.div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-caption font-black uppercase tracking-[0.2em] border-primary/30 text-primary bg-primary/5">
                  Operational level
                </Badge>
              </div>
              <CardTitle className="text-2xl font-black tracking-tighter uppercase italic text-shadow-glow">
                Divisão {currentLeague?.name}
              </CardTitle>
              <div className="flex items-center gap-2 text-caption text-muted-foreground font-black uppercase tracking-widest">
                <Timer className="w-3 h-3 text-primary" />
                {tempoCiclo ? (
                  <>Cycle reset in <span className="text-foreground">{tempoCiclo}</span></>
                ) : (
                  <>Ciclo semanal</>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="text-right">
              <div className="text-caption font-black text-muted-foreground uppercase tracking-widest mb-1">Xp protocol</div>
              <Badge 
                className="px-4 py-1.5 font-black text-xs shadow-glow border-none"
                style={{ backgroundColor: currentLeague?.color, color: 'white' }}
              >
                +{currentLeague?.xp_bonus_percent}% YIELD
              </Badge>
            </div>
          </div>
        </div>
        
        <div className="flex items-center justify-between px-4 py-6 relative bg-muted/60 rounded-2xl border border-border shadow-inner">
          <div className="absolute top-1/2 left-8 right-8 h-[2px] bg-muted -translate-y-1/2 z-0" />
          {leagues.map((league, idx) => {
            const isPast = idx < leagues.findIndex(l => l.id === myLeague.league_id);
            const isCurrent = league.id === myLeague.league_id;
            
            return (
              <div key={league.id} className="relative z-10 group cursor-help">
                <motion.div 
                  whileHover={{ scale: 1.3, rotate: 10 }}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg transition-all shadow-xl ${
                    isCurrent ? 'ring-2 ring-primary ring-offset-4 ring-offset-background scale-125' : 
                    isPast ? 'bg-primary/20 text-primary border border-primary/30' : 'bg-muted/30 text-muted-foreground border border-border'
                  }`}
                  style={isCurrent ? { backgroundColor: league.color, color: 'white', boxShadow: `0 0 20px ${league.color}40` } : {}}
                >
                  {isPast ? <ChevronRight className="w-5 h-5" /> : league.icon}
                </motion.div>
                <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 text-caption font-black opacity-0 group-hover:opacity-100 transition-all transform translate-y-1 group-hover:translate-y-0 whitespace-nowrap uppercase tracking-[0.2em] text-primary">
                  {league.name}
                </div>
              </div>
            );
          })}
        </div>
      </CardHeader>
      
      <CardContent className="space-y-6 relative">
        <div className="grid grid-cols-2 gap-4 relative z-10">
          <motion.div 
            whileHover={{ y: -5 }}
            className="p-5 rounded-3xl bg-muted/60 border border-border flex flex-col items-center justify-center space-y-2 group shadow-xl"
          >
            <span className="text-caption font-black text-muted-foreground uppercase tracking-[0.2em] group-hover:text-primary transition-colors">Combat rank</span>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                {getPositionIcon(userPosition)}
              </div>
              <span className="text-3xl font-black italic tracking-tighter text-shadow-glow">
                {userPosition === null ? "—" : `#${userPosition}`}
              </span>
            </div>
            {userPosition === null && (
              <span className="text-caption font-bold uppercase tracking-widest text-muted-foreground">Fora do top {leaderboard.length}</span>
            )}
          </motion.div>
          <motion.div 
            whileHover={{ y: -5 }}
            className="p-5 rounded-3xl bg-muted/60 border border-border flex flex-col items-center justify-center space-y-2 group shadow-xl"
          >
            <span className="text-caption font-black text-muted-foreground uppercase tracking-[0.2em] group-hover:text-warning-strong transition-colors">Weekly intel</span>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-warning/10 flex items-center justify-center">
                <Zap className="h-5 w-5 text-warning-strong fill-warning shadow-glow-sm" />
              </div>
              <span className="text-3xl font-black italic tracking-tighter text-shadow-glow"><AnimatedNumber value={myLeague.weekly_xp} /></span>
            </div>
          </motion.div>
        </div>

        <div className="space-y-2 px-2">
          <div className="flex justify-between text-caption font-black uppercase tracking-widest mb-1">
            {promotionSlots > 0 ? (
              <span className="text-success flex items-center gap-1">
                <Star className="w-3 h-3 fill-success" /> PROMOÇÃO (TOP {promotionSlots})
              </span>
            ) : <span />}
            {demotionSlots > 0 && (
              <span className="text-destructive">REBAIXAMENTO (ZONA DE RISCO)</span>
            )}
          </div>
          <div className="relative h-4 w-full rounded-full bg-muted/50 overflow-hidden border border-border p-1">
            <div className="absolute inset-0 bg-gradient-to-r from-success/10 via-transparent to-destructive/10" />
            <motion.div
              className="h-full w-4 bg-primary rounded-full shadow-[0_0_15px_rgba(var(--primary-rgb),0.5)] ring-1 ring-border"
              initial={{ left: "0%" }}
              animate={{ 
                left: `${leaderboard.length > 0 && userPosition !== null ? Math.min(96, ((userPosition - 1) / leaderboard.length) * 100) : 0}%` 
              }}
              transition={{ type: "spring", stiffness: 100 }}
              style={{ position: 'absolute' }}
            />
          </div>
        </div>

        <div className="bg-black/20 backdrop-blur-md rounded-[2.5rem] p-3 border border-border relative z-10">
          <div className="px-6 py-4 flex items-center justify-between border-b border-border mb-3">
            <span className="text-caption font-black uppercase tracking-[0.3em] text-primary flex items-center gap-3">
              <Trophy className="w-4 h-4" /> Global operatives
            </span>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-destructive/10 animate-pulse shadow-[0_0_8px_#ef4444]" />
              <span className="text-caption font-black uppercase tracking-widest text-muted-foreground">Live feed</span>
            </div>
          </div>
          
          <ScrollArea className="h-[280px] px-3">
            <div className="space-y-1 pb-2">
              {leaderboard.slice(0, 15).map((u, index) => {
                const position = index + 1;
                const isCurrentUser = u.user_id === myLeague.user_id;
                const typedUser = u as LeaderboardUser;

                return (
                  <motion.div
                    key={u.user_id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.03 }}
                    className={`flex items-center gap-4 p-4 rounded-2xl transition-all duration-300 ${
                      isCurrentUser ? 'bg-primary/25 ring-2 ring-primary/50 shadow-glow mx-1' : 'hover:bg-muted/60 border border-transparent hover:border-border'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-black italic tracking-tighter shadow-lg ${
                      getPositionStyle(position)
                    }`}>
                      {position}
                    </div>
                    <Avatar className="h-11 w-11 border-2 border-border shadow-2xl ring-2 ring-black/20">
                      <AvatarImage src={typedUser.profile?.avatar_url || undefined} />
                      <AvatarFallback className="bg-muted/50 text-xs font-black">
                        {typedUser.profile?.display_name?.charAt(0) || '?'}
                      </AvatarFallback>
                    </Avatar>
                    <span className={`flex-1 truncate text-sm tracking-tight ${isCurrentUser ? 'font-black uppercase' : 'font-bold'}`}>
                      {typedUser.profile?.display_name || 'Usuário'}
                    </span>
                    <div className="flex flex-col items-end">
                      <span className={`text-sm font-black italic ${isCurrentUser ? 'text-primary' : 'text-foreground'}`}>
                        {formatNumber(u.weekly_xp)}
                      </span>
                      <span className="text-caption uppercase font-black text-muted-foreground opacity-50 tracking-tighter">XP</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </ScrollArea>
        </div>
      </CardContent>
      
      <div className="p-4 bg-muted/60 border-t border-border text-center">
        <div className="text-caption font-black text-primary/40 tracking-[0.4em] uppercase">
          Victory is the only acceptable outcome
        </div>
      </div>
    </Card>
  );
});
