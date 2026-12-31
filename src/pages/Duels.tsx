import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Swords, Trophy, Target, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FloatingActionButton } from "@/components/FloatingActionButton";
import { PageWrapper } from "@/components/PageWrapper";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import { SEOHead } from "@/components/SEOHead";
import { useSEO } from "@/hooks/useSEO";
 import { PageShell } from "@/components/navigation";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useUserDuels, useAcceptDuel, useDeclineDuel, useCancelDuel, useCompleteDuel, useSettleDueDuels } from "@/hooks/useDuels";
import { useCurrentProfile } from "@/hooks/useProfiles";
import { DuelCard } from "@/components/duels/DuelCard";
import { CreateDuelDialog } from "@/components/duels/CreateDuelDialog";
import { SkeletonDuelList } from "@/components/ui/skeleton";
import { lerDestaque, PARAMETRO_DESTAQUE, useDestaqueDaUrl } from "@/hooks/useDestaqueDeNotificacao";
import { ErrorState } from "@/components/ui/error-state";

const Duels = () => {
  const { user, loading } = useAuth();
  // `?novo=1&oponente=<id>`: o link "desafiar" abre o dialogo de duelo ja' com
  // a pessoa escolhida, em vez de cair na pagina vazia.
  const [searchParams, setSearchParams] = useSearchParams();
  const abrirNovo = searchParams.get("novo") === "1";
  const oponenteDoLink = searchParams.get("oponente");
  const [dialogOpen, setDialogOpen] = useState(abrirNovo);
  const alterarDialogo = (aberto: boolean) => {
    setDialogOpen(aberto);
    if (!aberto && (abrirNovo || oponenteDoLink)) {
      setSearchParams((atuais) => {
        const proximos = new URLSearchParams(atuais);
        proximos.delete("novo");
        proximos.delete("oponente");
        return proximos;
      }, { replace: true });
    }
  };
  /** Nome do adversário do duelo que está sendo recusado/cancelado (etapa 124). */
  const [oponenteAtual, setOponenteAtual] = useState("");
  const [pendingAction, setPendingAction] = useState<{ duelId: string; type: 'accept' | 'decline' | 'cancel' | 'settle' } | null>(null);

  const { data: duels, isLoading: loadingDuels, isFetching: buscandoDuels, isError: erroDuels, refetch: refetchDuels } = useUserDuels(user?.id);
  useDestaqueDaUrl(!duels || buscandoDuels);
  // O duelo do aviso entra no historico mesmo que ja' esteja alem dos 6 recentes.
  const destaqueDoLink = lerDestaque(searchParams.get(PARAMETRO_DESTAQUE));
  const idNoLink = destaqueDoLink?.tipo === "duel" ? destaqueDoLink.id : null;
  const [dueloDoAviso, setDueloDoAviso] = useState(idNoLink);
  if (idNoLink && idNoLink !== dueloDoAviso) setDueloDoAviso(idNoLink);
  const { data: perfilAtual } = useCurrentProfile();
  const acceptDuel = useAcceptDuel();
  const declineDuel = useDeclineDuel({ oponente: oponenteAtual });
  const cancelDuel = useCancelDuel({ oponente: oponenteAtual });
  const completeDuel = useCompleteDuel();

  // Encerra no servidor os duelos que passaram do prazo e paga o prêmio ao vencedor.
  useSettleDueDuels(user?.id, perfilAtual?.xp);

  const recusarDuelo = (duelId: string, oponente: string) => {
    if (!user) return;
    setOponenteAtual(oponente);
    setPendingAction({ duelId, type: "decline" });
    declineDuel.mutate({ duelId, userId: user.id }, { onSettled: () => setPendingAction(null) });
  };

  const cancelarDuelo = (duelId: string, oponente: string) => {
    if (!user) return;
    setOponenteAtual(oponente);
    setPendingAction({ duelId, type: "cancel" });
    cancelDuel.mutate({ duelId, userId: user.id }, { onSettled: () => setPendingAction(null) });
  };

  const fabActions = [{ icon: Swords, label: "Novo duelo", onClick: () => setDialogOpen(true), color: "primary" as const }];

  const seo = useSEO();

  if (loading) {
    return (
      <PageShell margemPropria title="Duelos diretos" subtitle="Desafie colegas para competições 1v1" icon={<Swords className="h-6 w-6" />}>
        <PageWrapper pageName="Duelos" className="pb-24">
          <SkeletonDuelList items={2} />
        </PageWrapper>
      </PageShell>
    );
  }

  const activeDuels = duels?.filter(d => ['pending', 'accepted', 'active'].includes(d.status)) || [];
  const completedDuels = duels?.filter(d => ['completed', 'declined', 'cancelled'].includes(d.status)) || [];

   return (
     <PageShell margemPropria title="Duelos">
       <PageWrapper pageName="Duelos" className="pb-24">
         <SEOHead {...seo} />
         <div className="bg-background pb-24">
           <FloatingActionButton actions={fabActions} />
          <header className="mb-6 flex items-center justify-end gap-3 px-4 py-4">
            <Dialog open={dialogOpen} onOpenChange={alterarDialogo}>
              <DialogTrigger asChild><Button className="gap-2"><Target className="w-4 h-4" />Novo duelo</Button></DialogTrigger>
              <DialogContent aria-describedby={undefined} size="md"><DialogHeader><DialogTitle className="flex items-center gap-2"><Swords className="w-5 h-5 text-destructive" />Criar desafio</DialogTitle></DialogHeader>{user && <CreateDuelDialog userId={user.id} onClose={() => alterarDialogo(false)} oponenteInicial={oponenteDoLink} />}</DialogContent>
            </Dialog>
          </header>
           <div className="container max-w-4xl mx-auto px-6 py-8 space-y-8">
             <SectionErrorBoundary sectionName="Duelos Ativos">
               <section>
                 <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Shield className="w-5 h-5 text-success" />Duelos Ativos{activeDuels.length > 0 && <span className="text-sm font-normal text-muted-foreground">({activeDuels.length})</span>}</h2>
                 {loadingDuels ? (
                  <div aria-busy="true" aria-label="Carregando duelos">
                    <SkeletonDuelList items={2} />
                  </div>
                ) : erroDuels ? (
                  <ErrorState
                    compact
                    title="Não foi possível carregar os duelos"
                    description="Verifique a conexão e tente de novo."
                    onRetry={() => void refetchDuels()}
                  />
                ) : activeDuels.length === 0 ? (
                   <div className="text-center py-12 bg-card rounded-2xl border border-border"><Swords className="w-12 h-12 mx-auto text-muted-foreground mb-4" /><p className="text-muted-foreground mb-4">Nenhum duelo ativo</p><Button onClick={() => setDialogOpen(true)}>Criar primeiro duelo</Button></div>
                 ) : (
                   <div className="grid auto-rows-fr gap-4 md:grid-cols-2">
                     {activeDuels.map(duel => {
                       const isChallenger = duel.challenger_id === user!.id;
                       const opponentName = isChallenger ? (duel.opponent?.display_name || "Oponente") : (duel.challenger?.display_name || "Desafiante");
                       return <DuelCard key={duel.id} duel={duel} userId={user!.id} onAccept={() => { setPendingAction({ duelId: duel.id, type: 'accept' }); acceptDuel.mutate({ duelId: duel.id, userId: user!.id }, { onSettled: () => setPendingAction(null) }); }} onDecline={() => recusarDuelo(duel.id, opponentName)} onCancel={() => cancelarDuelo(duel.id, opponentName)} onSettle={() => { setPendingAction({ duelId: duel.id, type: 'settle' }); completeDuel.mutate({ duelId: duel.id, userId: user!.id }, { onSettled: () => setPendingAction(null) }); }} pendingAction={pendingAction} />;
                     })}
                   </div>
                 )}
               </section>
             </SectionErrorBoundary>
             {completedDuels.length > 0 && (
               <SectionErrorBoundary sectionName="Histórico de Duelos">
                 <section><h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Trophy className="w-5 h-5 text-gold" />Histórico</h2><div className="grid auto-rows-fr gap-4 md:grid-cols-2">{completedDuels.filter((duel, i) => i < 6 || duel.id === dueloDoAviso).map(duel => <DuelCard key={duel.id} duel={duel} userId={user!.id} />)}</div></section>
               </SectionErrorBoundary>
             )}
           </div>
         </div>
       </PageWrapper>
     </PageShell>
   );
};

export default Duels;
