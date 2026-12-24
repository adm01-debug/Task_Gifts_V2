import { useState, useCallback, useMemo, useRef, useEffect, useId } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { formatNumber } from "@/lib/format";
import { rotuloDoMenu } from "@/lib/routes";
 import { Coins, Package, Star, Target, ShoppingBag, History, Sparkles, ShoppingCart, LayoutGrid, Filter, Zap } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useUrlState } from "@/hooks/useUrlState";
import { useTempoEsgotado } from "@/hooks/useTempoEsgotado";
import { toast } from "@/components/ui/sonner";

import { CelebrationEffect } from "@/components/CelebrationEffect";
import { FlashSalesBanner } from "@/components/FlashSalesBanner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useHistoryModal } from "@/hooks/useHistoryModal";
import { useFlow } from "@/hooks/useFlow";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useShopRewards, usePurchaseReward, useActivePromotions } from "@/hooks/useShop";
import { useProfile } from "@/hooks/useProfiles";
import { useAuth } from "@/hooks/useAuth";
import { useSoundEffects } from "@/hooks/useSoundEffects";
import { useScrollHeader } from "@/hooks/useScrollHeader";
import { shopService, type ShopReward, type RewardCategory } from "@/services/shopService";
import { cn } from "@/lib/utils";
 import { PageShell } from "@/components/navigation";
 import { SEOHead } from "@/components/SEOHead";
 import { useSEO } from "@/hooks/useSEO";
import { RewardCard } from "@/components/shop/RewardCard";
import { PurchaseHistory } from "@/components/shop/PurchaseHistory";
import { PowerUpsPanel } from "@/components/shop/PowerUpsPanel";
import { ErrorState } from "@/components/ui/error-state";
import { PageContainer } from "@/components/navigation/PageContainer";
 import { SkeletonShopCard } from "@/components/ui/skeleton";
 import { EmptyState } from "@/components/ui/empty-state";

/**
 * Chave da operacao de resgate (etapa 9). Fica guardada por recompensa e saldo:
 * repetir o clique - ou recarregar a pagina e confirmar de novo - reenvia a
 * mesma chave, e o servidor devolve a compra original sem debitar de novo.
 * A chave e trocada quando a compra e confirmada (saldo muda) ou quando o
 * proximo resgate comeca.
 */
function chaveDoResgate(rewardId: string, coins: number): string {
  const storageKey = `loja:resgate:${rewardId}:${coins}`;
  try {
    const existente = window.localStorage.getItem(storageKey);
    if (existente) return existente;
    const nova = crypto.randomUUID();
    window.localStorage.setItem(storageKey, nova);
    return nova;
  } catch {
    // Armazenamento indisponivel (modo privado): a chave vale enquanto a pagina viver.
    return crypto.randomUUID();
  }
}

function esquecerChaveDoResgate(rewardId: string, coins: number): void {
  try {
    window.localStorage.removeItem(`loja:resgate:${rewardId}:${coins}`);
  } catch {
    // sem storage, nada a limpar
  }
}

const CATEGORIAS_LOJA = ["all", "product", "benefit", "experience"] as const;
const ABAS_LOJA = ["shop", "powerups", "history"] as const;
// Depois disso o dialogo libera a saida: requisicao pendurada nao pode prender o modal.
const TEMPO_MAXIMO_DE_ESPERA_MS = 15_000;

export default function Shop() {
  const seoConfig = useSEO();
  // Etapa 199: funil do resgate — quanto tempo do card ao comprovante.
  const funilDoResgate = useFlow("resgate");
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: profile, isLoading: profileLoading } = useProfile(user?.id ?? "");
  const { data: rewards, isLoading, isError, refetch } = useShopRewards();
  const { playEpicCelebrationSound, playLegendaryCelebrationSound } = useSoundEffects();
  // Item aberto vive em ?item=<id>: o link colado no Teams abre a recompensa
  // certa, e Voltar fecha o dialogo em vez de sair da loja.
  const [searchParams, setSearchParams] = useSearchParams();
  // `?reward=<id>` e' o nome usado nos links compartilhados (busca global e
  // notificacao); `?item=` continua valendo para os links ja' enviados.
  const itemDaUrl = searchParams.get("reward") ?? searchParams.get("item");
  const [selectedRewardId, setSelectedRewardId] = useState<string | null>(itemDaUrl);
  const selectedReward = useMemo(
    () => (selectedRewardId ? rewards?.find((r) => r.id === selectedRewardId) ?? null : null),
    [rewards, selectedRewardId],
  );

  const setSelectedReward = useCallback((reward: ShopReward | null, modo: "push" | "replace" = "replace") => {
    setSelectedRewardId(reward?.id ?? null);
    setSearchParams(
      (atuais) => {
        const proximos = new URLSearchParams(atuais);
        // Um so' nome na URL depois da acao: o link compartilhado volta a ser
        // canonico e fechar o dialogo nao deixa `?reward=` para tras.
        proximos.delete("reward");
        if (reward) proximos.set("item", reward.id);
        else proximos.delete("item");
        return proximos;
      },
      { replace: modo === "replace" },
    );
  }, [setSearchParams]);

  // Mudancas de URL feitas por fora (Voltar/Avancar, link colado) chegam aqui
  // na propria renderizacao, sem efeito e sem um quadro com o dialogo errado.
  const [itemAnterior, setItemAnterior] = useState(itemDaUrl);
  if (itemDaUrl !== itemAnterior) {
    setItemAnterior(itemDaUrl);
    setSelectedRewardId(itemDaUrl);
  }

  // Id que nao existe (link antigo, recompensa removida): avisa e limpa a URL
  // em vez de ficar com a loja aberta e nenhum dialogo.
  useEffect(() => {
    if (!rewards || !itemDaUrl) return;
    if (rewards.some((r) => r.id === itemDaUrl)) return;
    toast({
      title: "Recompensa não encontrada",
      description: "O link aponta para um item que não está mais na loja.",
      variant: "destructive",
    });
    setSearchParams(
      (atuais) => {
        const proximos = new URLSearchParams(atuais);
        proximos.delete("item");
        proximos.delete("reward");
        return proximos;
      },
      { replace: true },
    );
  }, [rewards, itemDaUrl, setSearchParams]);
  
  // Categoria na URL (?categoria=experience): abrir uma recompensa e voltar
  // nao joga o colaborador de novo no in?cio da loja.
  const [activeCategory, setActiveCategory] = useUrlState<"all" | RewardCategory>("categoria", "all", CATEGORIAS_LOJA);
  // Aba na URL tambem: sem isto o Voltar de /loja cai sempre em "Loja", mesmo
  // para quem estava no "Histórico".
  const [aba, setAba] = useUrlState("aba", "shop", ABAS_LOJA);
  const purchaseMutation = usePurchaseReward({ onVerResgates: () => setAba("history") });
  const [celebration, setCelebration] = useState<{ active: boolean; type: "epic" | "legendary" } | null>(null);
  const [purchasingRewardId, setPurchasingRewardId] = useState<string | null>(null);
  // Sem isto, fechar o dialogo (ESC, clique fora, Cancelar) no meio do envio parecia
  // desistencia: a requisicao seguia e o resgate se efetivava. Trava o fechamento
  // enquanto paga, com saida de emergencia se a requisicao pendurar.
  const envioDemorouDemais = useTempoEsgotado(purchaseMutation.isPending, TEMPO_MAXIMO_DE_ESPERA_MS);
  const __isScrolled = useScrollHeader(10);

  const triggerCelebration = useCallback((rarity: string) => {
    if (rarity === "legendary") { setCelebration({ active: true, type: "legendary" }); playLegendaryCelebrationSound(); }
    else if (rarity === "epic") { setCelebration({ active: true, type: "epic" }); playEpicCelebrationSound(); }
  }, [playEpicCelebrationSound, playLegendaryCelebrationSound]);

  const userCoins = profile?.coins ?? 0;
  const userLevel = profile?.level ?? 1;
  const filteredRewards = activeCategory === "all" ? rewards : rewards?.filter((r) => r.category === activeCategory);

  const { data: activePromotions } = useActivePromotions();
  const selectedPromotion = useMemo(
    () => activePromotions?.find((p) => p.reward_id === selectedReward?.id && p.is_active),
    [activePromotions, selectedReward?.id],
  );
  const selectedPrice = useMemo(() => {
    if (!selectedReward) return 0;
    if (!selectedPromotion) return selectedReward.price_coins;
    return shopService.getDiscountedPrice(selectedReward.price_coins, selectedPromotion.discount_percent, selectedPromotion.discount_coins);
  }, [selectedReward, selectedPromotion]);
  const selectedStock = selectedReward?.stock ?? null;
  const semEstoque = selectedStock !== null && selectedStock <= 0;
  const saldoInsuficiente = userCoins < selectedPrice;
  // Etapa 158: sem conexao o resgate nao pode ser enviado (o card ja barra a
  // abertura; isto cobre o dialogo aberto e a queda de rede no meio).
  const { isOffline } = useOnlineStatus();
  const podeConfirmar = !!selectedReward && !semEstoque && !saldoInsuficiente && !isOffline;
  const travadoPeloEnvio = purchaseMutation.isPending && !envioDemorouDemais;
  // Aviso de saldo/estoque fica ligado ao botao por aria-describedby.
  const avisoDoResgateId = useId();
  // Quem abriu o dialogo volta para o card no fim (foco devolvido).
  const abriuODialogo = useRef<Element | null>(null);
  const gatilhoInformado = useRef<Element | null>(null);
  const lembrarGatilho = (elemento: Element | null) => {
    gatilhoInformado.current = elemento;
  };
  useEffect(() => {
    if (selectedReward) {
      return;
    }
    const anterior = abriuODialogo.current;
    abriuODialogo.current = null;
    gatilhoInformado.current = null;
    if (anterior instanceof HTMLElement && document.contains(anterior)) {
      anterior.focus({ preventScroll: true });
    }
  }, [selectedReward]);

  // Depois de abrir, guarda o gatilho lembrado no clique (o Radix ja moveu o foco).
  useEffect(() => {
    if (selectedReward && !abriuODialogo.current && gatilhoInformado.current) {
      abriuODialogo.current = gatilhoInformado.current;
    }
  }, [selectedReward]);

  const chaveDaCompraRef = useRef<string | null>(null);
  // Comprovante do resgate: mostra status, saldo novo e para onde ir em seguida.
  const [recibo, setRecibo] = useState<{ id: string; saldo: number; nome: string; aprovacao: boolean } | null>(null);
    const [selecionadoParaRecibo, setSelecionadoParaRecibo] = useState<ShopReward | null>(null);
  const [celebracaoPendente, setCelebracaoPendente] = useState<string | null>(null);
  const saldoDaCompraRef = useRef<number>(0);

  const fecharRecibo = useCallback(() => {
    setRecibo(null);
    setSelecionadoParaRecibo(null);
    setSelectedReward(null);
    if (celebracaoPendente) {
      triggerCelebration(celebracaoPendente);
      setCelebracaoPendente(null);
    }
  }, [celebracaoPendente, triggerCelebration]);

  // Etapa 180: o Voltar do celular fecha a confirmacao em vez de sair da loja.
  const fecharResgate = useCallback(() => {
    if (recibo) fecharRecibo();
    else setSelectedReward(null);
  }, [recibo, fecharRecibo]);
  // ?item=<id> e' a propria entrada do modal: fechar troca a URL no lugar, sem
  // voltar de novo e sem sair da loja.
  const __historicoDoResgate = useHistoryModal(!!selectedReward || !!recibo, fecharResgate, {
    id: "resgate-loja",
    consumir: "substituir",
  });

  const handlePurchase = (reward: ShopReward) => {
    // Abre o dialogo com a chave da operacao; repetir o clique reusa a mesma.
    lembrarGatilho(
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null,
    );
    chaveDaCompraRef.current = chaveDoResgate(reward.id, userCoins);
    saldoDaCompraRef.current = userCoins;
    funilDoResgate.start();
    setSelectedReward(reward, "push");
  };

  const confirmPurchase = () => {
    if (!selectedReward) return;
    const rewardRarity = selectedReward.rarity;
    const rewardId = selectedReward.id;
    setPurchasingRewardId(rewardId);
    const requestId = chaveDaCompraRef.current ?? chaveDoResgate(rewardId, saldoDaCompraRef.current);
    chaveDaCompraRef.current = requestId;
    purchaseMutation.mutate({ rewardId, requestId }, {
      onSuccess: ({ purchase }) => {
        // Resgate efetivado: o proximo resgate da mesma recompensa e outra operacao.
        esquecerChaveDoResgate(rewardId, saldoDaCompraRef.current);
        chaveDaCompraRef.current = null;
        setSelecionadoParaRecibo(selectedReward);
        setRecibo({
          id: purchase.id,
          saldo: Math.max(0, saldoDaCompraRef.current - selectedPrice),
          nome: selectedReward.name,
          aprovacao: purchase.status === "pending",
        });
        // A celebracao so entra depois que o colaborador fecha o comprovante.
        setCelebracaoPendente(rewardRarity);
        funilDoResgate.done();
      },
      // Etapa 199: sem este onError o funil nao sabia diferenciar "desistiu" de
      // "o resgate falhou" — os dois viravam abandono.
      onError: (erro) => {
        funilDoResgate.fail(erro instanceof Error ? erro.message.slice(0, 80) : "desconhecido");
      },
      onSettled: () => setPurchasingRewardId(null),
    });
  };

   return (
     <PageShell 
       title={rotuloDoMenu("/loja")} 
       subtitle="Troque suas moedas por produtos e benefícios exclusivos"
       icon={<Sparkles className="w-6 h-6 text-warning-strong" />}
     >
       <SEOHead title={seoConfig.title} description={seoConfig.description} keywords={seoConfig.keywords} />
       {celebration && <CelebrationEffect isActive={celebration.active} type={celebration.type} onComplete={() => setCelebration(null)} />}
 
       <PageContainer className="p-4 md:p-6">
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
<<<<<<< HEAD
            className="mb-10 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1a1c2c] to-[#0d0e14] p-1 shadow-lg ring-1 ring-border"          >
=======
            className="mb-10 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1a1c2c] to-[#0d0e14] p-1 shadow-lg ring-1 ring-border"
          >
>>>>>>> 9e610d7c (feat(design): E076 - camadas de sobreposicao com nome)
            <div className="absolute inset-0 bg-gradient-to-br from-warning/10 via-transparent to-primary/20 opacity-50" />
            
            <div className="relative bg-card/90 backdrop-blur-3xl rounded-3xl p-8 md:p-10 flex flex-col md:flex-row items-center justify-between gap-8">
              <div className="flex items-center gap-6">
                <div className="relative">
                  <motion.div 
                    animate={{ rotate: 360 }}
                    transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                    className="absolute -inset-4 bg-gradient-to-r from-warning/10 to-warning/10 rounded-full opacity-20 blur-xl"
                  />
                  <div className="relative w-20 h-20 md:w-24 md:h-24 rounded-3xl bg-gradient-to-br from-warning/10 to-warning/10 flex items-center justify-center shadow-[0_0_40px_rgba(245,158,11,0.3)] ring-1 ring-border">
                    <Coins className="h-6 w-6 text-warning-strong" />
                  </div>
                </div>
                
                <div className="text-center md:text-left">
                  <p className="text-caption text-muted-foreground mb-1">Seu saldo de moedas</p>
                  <div className="flex items-baseline gap-2">
                    <p className="text-2xl font-bold tabular-nums text-foreground">
                      {formatNumber(userCoins)}
                    </p>
                    <span className="text-sm text-muted-foreground">Moedas</span>
                  </div>
                </div>
              </div>
              
              <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto">
                <div className="px-6 py-3 rounded-2xl bg-muted/60 border border-border backdrop-blur-md hidden lg:block">
                  <p className="text-caption font-bold text-muted-foreground uppercase tracking-wider mb-1">Status da carteira</p>
                  <p className="text-sm font-semibold text-success flex items-center gap-2">
                    <Star className="w-3 h-3 fill-success" />
                    {userLevel >= 10 ? "NÍVEL ELITE" : `NÍVEL ${userLevel}`}
                  </p>
                </div>
                <Button 
                  variant="outline" 
                  onClick={() => navigate('/estatisticas')}
                  className="w-full sm:w-auto h-14 px-8 rounded-2xl border-border hover:bg-muted/60 font-semibold uppercase tracking-wider text-xs transition-all hover:scale-105 active:scale-95"
                >
                  Histórico de ganhos
                </Button>
              </div>
            </div>
          </motion.div>
         <div className="space-y-12">
           <FlashSalesBanner onPurchase={(rewardId) => { const reward = rewards?.find(r => r.id === rewardId); if (reward) handlePurchase(reward); }} />
           
           <Tabs value={aba} onValueChange={setAba} className="space-y-8">
             <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
               <TabsList className="h-16 p-2 bg-card/80 backdrop-blur-md rounded-2xl border border-border w-fit">
                 <TabsTrigger value="shop" className="px-8 h-12 rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-bold text-xs gap-3 transition-all">
                   <ShoppingBag className="w-4 h-4" /> Recursos disponíveis
                 </TabsTrigger>
                 <TabsTrigger value="powerups" className="px-8 h-12 rounded-xl data-[state=active]:bg-muted data-[state=active]:text-foreground font-bold text-xs gap-3 transition-all">
                   <Zap className="w-4 h-4" /> Power-Ups
                 </TabsTrigger>
                 <TabsTrigger value="history" className="px-8 h-12 rounded-xl data-[state=active]:bg-muted data-[state=active]:text-foreground font-bold text-xs gap-3 transition-all">
                   <History className="w-4 h-4" /> Histórico de resgates
                 </TabsTrigger>
               </TabsList>

               <div className="flex items-center gap-3">
                 <div className="hidden sm:flex items-center gap-2 px-4 py-3 rounded-xl bg-card border border-border">
                   <Filter className="w-3.5 h-3.5 text-muted-foreground" />
                   <span className="text-caption font-semibold text-muted-foreground uppercase tracking-wider">Filtro ativo</span>
                 </div>
               </div>
             </div>

             <TabsContent value="shop" className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
               <div className="flex flex-wrap items-center gap-3 p-2 bg-muted/40 rounded-2xl border border-border w-fit">
                 {[
                   { id: "all", label: "Todos", icon: LayoutGrid },
                   { id: "product", label: "Produtos", icon: Package },
                   { id: "benefit", label: "Benefícios", icon: Star },
                   { id: "experience", label: "Experiências", icon: Target },
                 ].map((cat) => (
                   <Button 
                     key={cat.id}
                     variant={activeCategory === cat.id ? "default" : "ghost"} 
                     size="sm" 
                     onClick={() => setActiveCategory(cat.id as "all" | RewardCategory)}
                     className={cn(
                       "h-10 px-6 rounded-xl font-semibold text-xs gap-2 transition-all",
                       activeCategory === cat.id ? "shadow-lg shadow-primary/20" : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                     )}
                   >
                     <cat.icon className="w-3.5 h-3.5" />
                     {cat.label}
                   </Button>
                 ))}
               </div>

               {isLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <SkeletonShopCard key={i} />)}
                    </div>
                ) : isError ? (
                  <div className="py-12">
                    <ErrorState
                      variant="error"
                      compact
                      title="Falha ao carregar a loja"
                      description="Não foi possível buscar as recompensas agora. Suas moedas estão a salvo."
                      onRetry={() => { void refetch(); }}
                    />
                  </div>
                ) : filteredRewards && filteredRewards.length > 0 ? (
                 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                   <AnimatePresence mode="popLayout">
                      {filteredRewards.map((reward) => (
                       <RewardCard
                        key={reward.id}
                        reward={reward}
                        userCoins={userCoins}
                        coinsLoading={profileLoading}
                        onPurchase={handlePurchase}
                        purchasingRewardId={purchasingRewardId}
                        resgateEmAndamento={!!purchasingRewardId}
                      />
                     ))}
                   </AnimatePresence>
                 </div>
                ) : (
                  <div className="py-20">
                    <EmptyState 
                      icon={ShoppingCart}
                      title="Módulos indisponíveis"
                      description="O estoque desta categoria está atualmente em manutenção. Nossos agentes estão reabastecendo o sistema."
                      action={{ label: "Voltar para o inventário completo", onClick: () => setActiveCategory("all") }}
                    />
                  </div>
                )}
             </TabsContent>
             <TabsContent value="powerups" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
               <PowerUpsPanel userCoins={userCoins} />
             </TabsContent>
             <TabsContent value="history" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
               <PurchaseHistory />
             </TabsContent>
           </Tabs>
         </div>
       </PageContainer>
        <Dialog open={!!selectedReward || !!recibo} onOpenChange={(aberto) => { if (!aberto && travadoPeloEnvio) return; if (!aberto) fecharResgate(); }}>
          <DialogContent
            aria-busy={purchaseMutation.isPending}
            showClose={!travadoPeloEnvio}
            className="max-w-md bg-card border-border rounded-3xl shadow-[0_0_50px_rgba(0,0,0,0.8)]"
            bodyClassName="p-0"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent pointer-events-none" />
            
            {recibo ? (
              <div className="p-8 space-y-8 relative">
                <DialogHeader className="space-y-2">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-2 h-2 rounded-full bg-success" />
                    <span className="text-xs font-semibold text-success uppercase tracking-[0.4em]">Resgate registrado</span>
                  </div>
                  <DialogTitle className="text-secao text-foreground">Resgate enviado</DialogTitle>
                  <DialogDescription className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {recibo.nome} · código {recibo.id.slice(0, 8)}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-3">
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/50 border border-border">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</span>
                    <span className="text-sm font-semibold uppercase tracking-wider text-success">
                      {recibo.aprovacao ? "Aguardando aprovação" : "Confirmado"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/50 border border-border">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Saldo atual</span>
                    <div className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-warning-strong" />
                      <span className="text-xl font-bold italic tracking-wide text-foreground">{formatNumber(recibo.saldo)}</span>
                    </div>
                  </div>
                  {recibo.aprovacao && (
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Próximo passo: a equipe de RH avalia o pedido e você acompanha em Meus resgates.
                    </p>
                  )}
                </div>

                <DialogFooter className="flex flex-col sm:flex-row gap-4 pt-4">
                  <Button
                    variant="ghost"
                    onClick={fecharRecibo}
                    className="h-14 rounded-2xl font-semibold uppercase text-xs tracking-wider text-muted-foreground hover:text-foreground hover:bg-muted"
                  >
                    Continuar na loja
                  </Button>
                  <Button
                    onClick={() => { setAba("history"); fecharRecibo(); }}
                    className="h-14 flex-1 rounded-2xl font-semibold uppercase text-xs tracking-[0.3em] bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    Ver meus resgates
                  </Button>
                </DialogFooter>
              </div>
            ) : (
            <div className="p-8 space-y-8 relative">
              <DialogHeader className="space-y-2">
                <DialogTitle className="text-2xl font-bold text-foreground">Confirmar resgate</DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  {selectedReward
                    ? `Você vai usar ${formatNumber(selectedPrice)} moedas para resgatar ${selectedReward.name}. Saldo depois do resgate: ${formatNumber(Math.max(userCoins - selectedPrice, 0))} moedas.`
                    : "Confira o prêmio e o custo antes de confirmar."}
                </DialogDescription>
              </DialogHeader>

              {selectedReward && (
                <div className="space-y-6">
                  <div className="flex items-center gap-6 p-4 rounded-2xl bg-muted/60 border border-border ring-1 ring-border">
                    <div className={cn(
                      "w-20 h-20 rounded-2xl flex items-center justify-center text-3xl shadow-lg relative overflow-hidden",
                      selectedReward.rarity === "legendary" ? "bg-gradient-to-br from-warning/10 to-warning/10" : 
                      selectedReward.rarity === "epic" ? "bg-gradient-to-br from-purple-500 to-pink-600" : 
                      selectedReward.rarity === "rare" ? "bg-gradient-to-br from-blue-500 to-cyan-600" : "bg-muted"
                    )}>
                      <div className="absolute inset-0 bg-muted pointer-events-none" />
                      {shopService.getCategoryConfig(selectedReward.category).icon}
                    </div>
                    <div className="flex-1 space-y-1">
                      <h3 className="font-bold uppercase italic tracking-wide text-xl text-foreground">{selectedReward.name}</h3>
                      <p className="text-caption font-bold text-muted-foreground uppercase tracking-tight line-clamp-2">{selectedReward.description}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/50 border border-border">
                      <span className="text-caption font-semibold text-muted-foreground uppercase tracking-wider">Custo operacional</span>
                      <div className="flex items-center gap-2">
                        <Coins className="w-4 h-4 text-warning-strong" />
                        <span className="text-xl font-bold italic tracking-wide text-foreground">
                          {selectedPromotion && selectedPromotion.discount_coins == null && selectedPromotion.discount_percent != null && (
                            <span className="text-sm text-muted-foreground line-through mr-2">{formatNumber(selectedReward.price_coins)}</span>
                          )}
                          {formatNumber(selectedPrice)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/50 border border-border">
                      <span className="text-caption font-semibold text-muted-foreground uppercase tracking-wider">Saldo remanescente</span>
                      <div className="flex items-center gap-2">
                        <Coins className="w-4 h-4 text-muted-foreground" />
                        <span className={cn("text-xl font-bold italic tracking-wide", saldoInsuficiente ? "text-destructive" : "text-foreground")}>{formatNumber(userCoins - selectedPrice)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {selectedReward && !podeConfirmar && (semEstoque || saldoInsuficiente || isOffline) && (
                <p
                  id={avisoDoResgateId}
                  className="text-sm font-medium text-destructive"
                  aria-live="polite"
                >
                  {semEstoque
                    ? "Sem estoque — aguarde a reposição."
                    : saldoInsuficiente
                      ? `Saldo insuficiente: faltam ${formatNumber(selectedPrice - userCoins)} moedas para este resgate.`
                      : "Sem conexão — o resgate volta a funcionar quando a internet retornar."}
                </p>
              )}

              {envioDemorouDemais && (
                <p role="status" className="text-sm font-medium text-warning-strong">
                  A confirmação está demorando. Confira a aba Histórico de resgates antes de tentar de novo
                </p>
              )}

              {/* Etapa 181: quem fecha o aviso de erro perdia a informacao (so havia toast). */}
              {!recibo && purchaseMutation.isError && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  O resgate não foi concluído:{" "}
                  {purchaseMutation.error instanceof Error
                    ? purchaseMutation.error.message
                    : "tente novamente."}
                </p>
              )}

              <DialogFooter className="flex flex-col sm:flex-row gap-4 pt-4">
                <Button 
                  variant="ghost" 
                  disabled={travadoPeloEnvio}
                  disabledReason={travadoPeloEnvio ? "Aguarde a confirmação do resgate" : undefined}
                  onClick={() => setSelectedReward(null)}
                  className="h-14 rounded-2xl font-bold text-sm text-muted-foreground hover:text-foreground hover:bg-muted/60"
                >
                  Cancelar
                </Button>
                <Button 
                  onClick={confirmPurchase} 
                  disabled={purchaseMutation.isPending || !podeConfirmar}
                  aria-describedby={!podeConfirmar && (semEstoque || saldoInsuficiente || isOffline) ? avisoDoResgateId : undefined}
                  className="h-14 flex-1 rounded-2xl font-bold text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-all active:scale-95 shadow-[0_0_30px_rgba(255,255,255,0.1)] disabled:opacity-40 disabled:shadow-none"
                >
                  {purchaseMutation.isPending ? "Resgatando…" : isOffline ? "Sem conexão" : "Confirmar resgate"}
                </Button>
              </DialogFooter>
            </div>
            )}
          </DialogContent>
          </Dialog>
     </PageShell>
   );
 }
