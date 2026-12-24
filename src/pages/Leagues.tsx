 import { Shield, History, Zap, Crown, Award, ChevronRight, Trophy } from "lucide-react";
 import { motion } from "framer-motion";
 import { useState } from "react";
 import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
 import { Badge } from "@/components/ui/badge";
 import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useLeagues } from "@/hooks/useLeagues";

import { LeagueCard } from "@/components/LeagueCard";
import type { LeagueHistory } from "@/services/leaguesService";
 import { PageWrapper } from "@/components/PageWrapper";
 import { SEOHead } from "@/components/SEOHead";
  import { PageShell } from "@/components/navigation";
   import { EmptyState } from "@/components/ui/empty-state";
   import { Skeleton } from "@/components/ui/skeleton";
   import { Progress } from "@/components/ui/progress";
import { metaDoCiclo, percentoDoCiclo } from "@/lib/ligaBarra";
import { perksDaDivisao } from "@/lib/ligaPerks";

const ICONES_DOS_PERKS = [Zap, Crown, Award] as const;
// Classes literais: Tailwind JIT nao gera `bg-${cor}`.
const CLASSES_DOS_PERKS = [
  ["bg-primary/20", "border-primary/30", "text-primary"],
  ["bg-warning/20", "border-warning/30", "text-warning-strong"],
  ["bg-chart-4/20", "border-chart-4/30", "text-chart-4"],
] as const;
 
 export default function Leagues() {
    const { leagues, myLeague, leaderboard, history, isLoading, error } = useLeagues();
   const [analiseAberta, setAnaliseAberta] = useState(false);
 
   return (
     <PageShell 
       title="Ligas & divisões" 
       subtitle="Suba nas divisões e prove sua maestria competindo com outros usuários"
       icon={<Shield className="w-6 h-6 text-primary" />}
       hideHeader
     >
       <PageWrapper pageName="Ligas">
         <SEOHead
           title="Ligas & divisões | task gifts"
           description="Participe das ligas semanais e avance nas divisões competindo com outros usuários."
         />
         
            <div className="container max-w-7xl mx-auto p-4 md:p-10 space-y-12 pb-32 relative">
              {/* Ambient background elements */}
              <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/5 blur-[150px] pointer-events-none" />
              <div className="absolute bottom-1/4 right-0 w-80 h-80 bg-primary/5 blur-[120px] pointer-events-none" />

             {isLoading ? (
               <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                 <div className="lg:col-span-8 space-y-6">
                   <Skeleton className="h-[600px] w-full rounded-3xl" />
                 </div>
                 <div className="lg:col-span-4 space-y-6">
                   <Skeleton className="h-[300px] w-full rounded-3xl" />
                   <Skeleton className="h-[300px] w-full rounded-3xl" />
                 </div>
               </div>
             ) : error ? (
               <div className="rounded-3xl border border-destructive/30 bg-destructive/5 p-8">
                 <h3 className="text-lg font-bold uppercase tracking-wider text-destructive">
                   Não foi possível carregar as ligas
                 </h3>
                 <p className="mt-2 text-sm text-muted-foreground">
                   {(error as Error)?.message ?? "Erro desconhecido."}
                 </p>
               </div>
             ) : (
               <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                 {/* Main Content: League Card & Leaderboard */}
                 <div className="lg:col-span-8 space-y-8">
                    <motion.div
                      initial={{ opacity: 0, y: 30 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6 }}
                    >
                      <LeagueCard />
                    </motion.div>
                    
                    {/* Benefits Section */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-3 px-2">
                        <Shield className="w-5 h-5 text-primary" />
                        <h3 className="text-sm font-semibold uppercase tracking-[0.3em] text-foreground">Perks da divisão</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {perksDaDivisao(myLeague?.league, leagues).map((benefit, i) => {
                          const Icone = ICONES_DOS_PERKS[i];
                          const [caixa, borda, icone] = CLASSES_DOS_PERKS[i];
                          return (
                            <motion.div
                              key={benefit.titulo}
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 0.4 + i * 0.1 }}
                              whileHover={{ y: -8, scale: 1.02 }}
<<<<<<< HEAD
                              className="p-8 rounded-3xl bg-card backdrop-blur-2xl border border-border flex flex-col items-center text-center space-y-4 hover:border-primary/40 hover:bg-card/80 transition-all shadow-lg group relative overflow-hidden"                            >
=======
                              className="p-8 rounded-3xl bg-card backdrop-blur-2xl border border-border flex flex-col items-center text-center space-y-4 hover:border-primary/40 hover:bg-card/80 transition-all shadow-lg group relative overflow-hidden"
                            >
>>>>>>> 9e610d7c (feat(design): E076 - camadas de sobreposicao com nome)
                              <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                                <Icone className="w-16 h-16" />
                              </div>
                              <div className={`w-16 h-16 rounded-2xl ${caixa} flex items-center justify-center shadow-glow-sm transform group-hover:rotate-6 transition-transform border ${borda}`}>
                                <Icone className={`w-8 h-8 ${icone}`} />
                              </div>
                              <h4 className="font-semibold uppercase text-xs tracking-[0.25em] text-foreground group-hover:text-primary transition-colors">{benefit.titulo}</h4>
                              <p className="text-2xl font-bold text-foreground">{benefit.valor}</p>
                              <p className="text-caption text-muted-foreground leading-relaxed font-medium uppercase tracking-wider">{benefit.descricao}</p>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                 </div>
                 
                 {/* Sidebar: History & Rewards */}
                 <div className="lg:col-span-4 space-y-8">
<<<<<<< HEAD
                    <Card className="border-none bg-card backdrop-blur-3xl ring-1 ring-border overflow-hidden rounded-3xl shadow-lg">                      <CardHeader className="bg-card py-6 px-8 border-b border-border">
=======
                    <Card className="border-none bg-card backdrop-blur-3xl ring-1 ring-border overflow-hidden rounded-3xl shadow-lg">
                      <CardHeader className="bg-card py-6 px-8 border-b border-border">
>>>>>>> 9e610d7c (feat(design): E076 - camadas de sobreposicao com nome)
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-xs font-semibold uppercase tracking-[0.3em] flex items-center gap-3 text-primary">
                            <History className="h-4 w-4" />
                            Field reports
                          </CardTitle>
                          <Badge variant="outline" className="border-primary/20 text-caption font-semibold uppercase tracking-wider text-muted-foreground">Archive v2.0</Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="p-8">
                       {history.length === 0 ? (
                         <EmptyState 
                           icon={History}
                           title="Início da carreira"
                           description="Suas conquistas e promoções semanais serão eternizadas aqui."
                           compact
                         />
                       ) : (
                         <div className="space-y-4">
                           {history.map((entry: LeagueHistory) => (
                              <div key={entry.id} className="relative pl-8 pb-8 border-l border-primary/20 last:border-0 last:pb-0">
                                <div className="absolute left-[-5px] top-0 w-2.5 h-2.5 rounded-full bg-background ring-2 ring-primary flex items-center justify-center">
                                  <div className="w-1 h-1 rounded-full bg-primary animate-pulse shadow-glow" />
                               </div>
                                <div className="flex flex-col gap-3">
                                 <div className="flex items-center justify-between">
                                    <span className={`text-caption font-semibold uppercase tracking-[0.15em] italic ${entry.change_type === 'promotion' ? 'text-success' : 'text-destructive'}`}>
                                      {entry.change_type === "promotion" ? "PROMOTION" : entry.change_type === "demotion" ? "REASSIGNED" : "MAINTAINED"}
                                   </span>
                                    <span className="text-caption font-semibold text-muted-foreground uppercase tracking-wider">Ciclo anterior</span>
                                 </div>
                                  <div className="flex flex-col gap-3">
                                    <div className="flex items-center justify-between">
                                      <Badge variant="secondary" className="text-caption font-semibold bg-primary/20 text-primary border-primary/30 py-1 px-3 italic">{entry.weekly_xp} INTEL</Badge>
                                      <span className="text-caption text-muted-foreground font-semibold uppercase tracking-wide">Elite performance</span>
                                   </div>
                                    <div className="relative h-1.5 w-full bg-card rounded-full overflow-hidden">
                                      <motion.div 
                                        initial={{ width: 0 }}
                                        animate={{ width: `${percentoDoCiclo(entry.weekly_xp, metaDoCiclo(entry, leagues, history))}%` }}
                                        className="h-full bg-primary shadow-glow-sm"
                                      />
                                    </div>
                                 </div>
                               </div>
                             </div>
                           ))}
                         </div>
                       )}
                     </CardContent>
                   </Card>
 
                    <Card className="border-none bg-gradient-to-br from-primary/30 to-primary/5 ring-1 ring-primary/40 overflow-hidden rounded-3xl shadow-[0_0_50px_rgba(var(--primary-rgb),0.1)]">
                      <CardContent className="p-8 space-y-6">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center shadow-glow">
                            <Crown className="w-6 h-6 text-white" />
                         </div>
                          <div className="space-y-1">
                            <h4 className="font-semibold uppercase text-sm tracking-[0.2em] text-foreground">Sua divisão</h4>
                            <p className="text-caption text-muted-foreground font-semibold uppercase tracking-wider">
                              {myLeague?.league?.name ?? "Sem divisão ativa"}
                            </p>
                         </div>
                       </div>
                        <div className="space-y-3">
                          <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/40 border border-border backdrop-blur-md">
                            <span className="text-caption font-semibold uppercase tracking-wider">Bônus de XP</span>
                            <Badge className="bg-success/10 font-bold">
                              {myLeague?.league ? `+${myLeague.league.xp_bonus_percent}%` : "—"}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/40 border border-border backdrop-blur-md">
                            <span className="text-caption font-semibold uppercase tracking-wider">Vagas de promoção</span>
                            <Badge className="bg-primary font-bold">
                              {myLeague?.league ? myLeague.league.promotion_slots : "—"}
                            </Badge>
                          </div>
                       </div>
                        <Dialog open={analiseAberta} onOpenChange={setAnaliseAberta}>
                          <DialogTrigger asChild>
                            <motion.button 
                              whileHover={{ scale: 1.02, boxShadow: "0 0 28px rgba(var(--primary-rgb), 0.7)" }}
                              whileTap={{ scale: 0.98 }}
                              type="button"
                              aria-label="Analisar todas as divisões"
                              className="w-full py-4 rounded-2xl bg-primary text-primary-foreground font-semibold uppercase text-caption tracking-[0.3em] shadow-glow flex items-center justify-center gap-2 transition-all"
                            >
                              Analyze All Divisions <ChevronRight className="w-4 h-4" />
                            </motion.button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                            <DialogHeader>
                              <DialogTitle className="flex items-center gap-2">
                                <Trophy className="h-5 w-5 text-primary" />
                                Análise das divisões
                              </DialogTitle>
                              <DialogDescription>
                                Sua posição atual, o placar da sua divisão e a progressão completa entre divisões.
                              </DialogDescription>
                            </DialogHeader>

                            <section className="space-y-3">
                              <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Sua posição</h3>
                              {myLeague ? (
                                <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-3">
                                  <div className="flex items-center justify-between gap-3">
                                    <span className="font-bold">{myLeague.league?.name ?? "Divisão atual"}</span>
                                    <Badge variant="outline" className="border-primary/40 text-primary">
                                      {myLeague.rank_in_league ? `#${myLeague.rank_in_league}` : "sem ranking"}
                                    </Badge>
                                  </div>
                                  <p className="text-caption text-muted-foreground">
                                    {myLeague.weekly_xp} XP nesta semana · ciclo iniciado em {new Date(myLeague.week_start).toLocaleDateString("pt-BR")}
                                  </p>
                                </div>
                              ) : (
                                <EmptyState icon={Trophy} title="Sem divisão" description="Você ainda não entrou em uma divisão." compact />
                              )}
                            </section>

                            <section className="space-y-3">
                              <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Placar da divisão</h3>
                              {leaderboard.length === 0 ? (
                                <EmptyState icon={Trophy} title="Sem placar" description="Sem placar disponível para a sua divisão." compact />
                              ) : (
                                <ol className="space-y-2">
                                  {leaderboard.slice(0, 10).map((entrada, indice) => (
                                    <li key={entrada.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-2 text-sm">
                                      <span className="flex items-center gap-3 min-w-0">
                                        <span className="w-6 text-caption font-semibold text-muted-foreground">#{indice + 1}</span>
                                        <span className="truncate">{entrada.profile?.display_name ?? "Participante"}</span>
                                      </span>
                                      <span className="text-caption font-semibold text-primary shrink-0">{entrada.weekly_xp} XP</span>
                                    </li>
                                  ))}
                                </ol>
                              )}
                            </section>

                            <section className="space-y-3">
                              <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Todas as divisões</h3>
                              {leagues.length === 0 ? (
                                <EmptyState icon={Shield} title="Nenhuma divisão" description="Nenhuma divisão cadastrada." compact />
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-sm">
                                    <thead>
                                      <tr className="text-caption uppercase tracking-wider text-muted-foreground">
                                        <th className="text-left py-2 pr-3">Divisão</th>
                                        <th className="text-right py-2 px-3">XP mínimo</th>
                                        <th className="text-right py-2 px-3">Bônus</th>
                                        <th className="text-right py-2 pl-3">Vagas</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {[...leagues].sort((a, b) => a.tier - b.tier).map(liga => (
                                        <tr key={liga.id} className="border-t border-border">
                                          <td className="py-2 pr-3 font-medium">{liga.name}</td>
                                          <td className="py-2 px-3 text-right">{liga.min_xp_weekly}</td>
                                          <td className="py-2 px-3 text-right">{liga.xp_bonus_percent}%</td>
                                          <td className="py-2 pl-3 text-right text-caption text-muted-foreground">
                                            {liga.promotion_slots}↑ / {liga.demotion_slots}↓
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </section>
                          </DialogContent>
                        </Dialog>
                     </CardContent>
                   </Card>
                 </div>
               </div>
             )}
           </div>
       </PageWrapper>
     </PageShell>
   );
 }