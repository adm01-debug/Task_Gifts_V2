 import { forwardRef } from "react";
 import { motion } from "framer-motion";
 import { Coins, Zap, Crown, Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/lib/format";
 import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { shopService, type ShopReward } from "@/services/shopService";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
 import { cn } from "@/lib/utils";

interface RewardCardProps {
  reward: ShopReward;
  userCoins: number;
  /** Saldo ainda carregando: mostra espera em vez de acusar saldo insuficiente. */
  coinsLoading?: boolean;
  onPurchase: (reward: ShopReward) => void;
  purchasingRewardId: string | null;
  /** Outra recompensa esta sendo resgatada: evita gastar o saldo duas vezes. */
  resgateEmAndamento?: boolean;
}

 export const RewardCard = forwardRef<HTMLDivElement, RewardCardProps>(function RewardCard(
   { reward, userCoins, coinsLoading = false, onPurchase, purchasingRewardId, resgateEmAndamento = false },
   ref
 ) {
   const isPurchasing = purchasingRewardId === reward.id;
   const rarityConfig = shopService.getRarityConfig(reward.rarity);
   const categoryConfig = shopService.getCategoryConfig(reward.category);
   const inStock = reward.stock === null || reward.stock > 0;
  const { isOffline } = useOnlineStatus();
   const canAfford = !coinsLoading && userCoins >= reward.price_coins;
   const faltam = Math.max(0, reward.price_coins - userCoins);
   const motivoId = `motivo-${reward.id}`;
   const progresso = reward.price_coins > 0 ? Math.min(100, (userCoins / reward.price_coins) * 100) : 100;
   const bloqueadoSemSaldo = !coinsLoading && !canAfford && inStock;
 
    const rarityColor = reward.rarity === "legendary" ? "#f59e0b" : reward.rarity === "epic" ? "#a855f7" : reward.rarity === "rare" ? "#3b82f6" : "#64748b";

   return (
     <motion.div
       ref={ref}
       initial={{ opacity: 0, y: 20 }}
       animate={{ opacity: 1, y: 0 }}
        whileHover={{ y: -8 }}
        className="h-full group"
     >
        <Card className={cn(
          "relative overflow-hidden h-full border-none transition-all duration-500 bg-card shadow-lg ring-1 ring-border",
          // group-hover em vez de estado React: reage igual ao toque no mobile.
          "group-hover:ring-border group-hover:shadow-[0_0_30px_rgba(0,0,0,0.5)]"
        )}>
         {/* Rarity Background Glow */}
          <div 
            className="absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity duration-500 pointer-events-none blur-3xl"
            style={{ background: `radial-gradient(circle at center, ${rarityColor}, transparent 70%)` }} 
          />

          {/* Animated Scanline Effect */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-20">
            <motion.div 
              animate={{ y: ["0%", "200%"] }}
              transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
              className="w-full h-1/2 bg-gradient-to-b from-transparent via-white/5 to-transparent"
            />
          </div>
 
          {/* Header Status */}
          <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-start z-20">
             <div className="flex flex-col gap-1">
               {reward.stock !== null && (
                 <Badge variant="secondary" className={cn(
                   "border border-border bg-background text-xs font-semibold uppercase tracking-wider text-foreground px-2 py-0.5",
                   reward.stock === 0 && "border-destructive/40 text-destructive"
                 )}>
                   {reward.stock > 0 ? `${reward.stock} unid.` : "Esgotado"}
                 </Badge>
               )}
               {reward.stock !== null && reward.stock <= 5 && reward.stock > 0 && (
                 <div className="text-xs font-semibold text-warning-strong uppercase tracking-wide">
                   Estoque crítico
                 </div>
               )}
             </div>
 
             <Badge className={cn(
               "px-2 py-0.5 text-xs font-semibold uppercase tracking-wider border-none shadow-lg",
               reward.rarity === "legendary" ? "bg-warning text-warning-foreground" : 
               reward.rarity === "epic" ? "bg-purple-600 text-on-media" : 
               reward.rarity === "rare" ? "bg-blue-600 text-on-media" : "bg-muted text-muted-foreground"
             )}>
               {rarityConfig.label}
             </Badge>
          </div>
  
          <CardContent className="pt-20 pb-6 px-6 flex flex-col h-full relative z-10">
            {/* Reward Display */}
            <div className="flex justify-center mb-8 relative">
              <div className="absolute inset-0 bg-muted/60 rounded-full blur-3xl opacity-20 group-hover:opacity-40 transition-opacity" />
              
             <motion.div
                whileHover={{ scale: 1.1 }}
                transition={{ duration: 0.5 }}
                className={cn(
<<<<<<< HEAD
                  "w-24 h-24 rounded-3xl flex items-center justify-center text-4xl relative z-10 shadow-lg ring-2 ring-border",                  reward.rarity === "legendary" ? "bg-gradient-to-br from-warning/10 to-warning/10" : 
=======
                  "w-24 h-24 rounded-3xl flex items-center justify-center text-4xl relative z-10 shadow-lg ring-2 ring-border",
                  reward.rarity === "legendary" ? "bg-gradient-to-br from-warning/10 to-warning/10" : 
>>>>>>> 9e610d7c (feat(design): E076 - camadas de sobreposicao com nome)
                  reward.rarity === "epic" ? "bg-gradient-to-br from-purple-500 to-pink-600" : 
                  reward.rarity === "rare" ? "bg-gradient-to-br from-blue-500 to-cyan-600" : "bg-muted"
                )}
             >
                <div className="absolute inset-0 bg-gradient-to-tr from-white/20 to-transparent pointer-events-none rounded-3xl" />
                                {reward.image_url ? (
                                  <img
                                    src={reward.image_url}
                                    alt={reward.name}
                                    loading="lazy"
                                    decoding="async"
                                    width={96}
                                    height={96}
                                    className="absolute inset-0 w-full h-full object-cover rounded-3xl filter group-hover:brightness-110 transition-all"
                                  />
                                ) : (
                                  <span className="drop-shadow-lg filter group-hover:brightness-110 transition-all">
                                    {categoryConfig.icon}
                                  </span>
                                )}
                
                {reward.rarity === "legendary" && (
                  <div className="absolute -top-2 -right-2">
                    <motion.div animate={{ rotate: 360 }} transition={{ duration: 10, repeat: Infinity, ease: "linear" }}>
                      <Crown className="w-8 h-8 text-warning-strong drop-shadow-[0_0_10px_rgba(245,158,11,0.8)]" />
                    </motion.div>
                  </div>
                )}
              </motion.div>
           </div>
 
            <div className="flex-1 space-y-3 mb-8">
              <div className="space-y-1">
                <div className="flex items-center justify-center gap-2">
                  {/* Etapa 110: caixa-alta e tracking ficam so neste eyebrow curto; o resto
                    do card usa a escala normal. */}
                  <span className="text-caption font-semibold text-primary uppercase tracking-[0.2em]">{categoryConfig.label}</span>
                </div>
                <h3 className="text-lg font-semibold leading-snug text-center text-foreground group-hover:text-primary transition-colors line-clamp-2" title={reward.name}>
                  {reward.name}
                </h3>
              </div>
              
              <p className="text-sm text-muted-foreground text-center leading-relaxed line-clamp-2 px-2">
               {reward.description}
             </p>
           </div>
 
            <div className="mt-auto space-y-3">
              <div className="relative group/price">
                <div className="absolute inset-0 bg-primary/10 blur-xl opacity-0 group-hover/price:opacity-100 transition-opacity" />
                <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-muted/50 border border-border group-hover:border-primary/30 transition-all">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-warning/10 flex items-center justify-center border border-warning/40">
                      <Coins className="w-3.5 h-3.5 text-warning-strong" />
                    </div>
                    <span className="text-caption font-semibold text-muted-foreground uppercase tracking-wide">Preço</span>
                  </div>
                  <span className="text-2xl font-bold tracking-tight text-foreground">
                    {formatNumber(reward.price_coins)}
                  </span>
                </div>
             </div>
             
              {/* O motivo do bloqueio fica em fluxo, acima do botao: e a informacao mais util de quem nao consegue resgatar. */}
              <div id={motivoId} aria-live="polite" className="space-y-1.5">
                {isOffline && (
                  <p className="text-xs font-bold text-warning-strong flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5" aria-hidden="true" />
                    Sem conexão: resgate indisponível
                  </p>
                )}
                {coinsLoading && (
                  <p className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5" aria-hidden="true" />
                    Carregando seu saldo...
                  </p>
                )}
                {bloqueadoSemSaldo && (
                  <>
                    <p className="text-xs font-bold text-destructive flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5" aria-hidden="true" />
                      Faltam {formatNumber(faltam)} moedas
                    </p>
                    <div
                      role="progressbar"
                      aria-label="Progresso do saldo até o preço"
                      aria-valuemin={0}
                      aria-valuemax={reward.price_coins}
                      aria-valuenow={Math.min(userCoins, reward.price_coins)}
                      className="h-1.5 rounded-full bg-muted overflow-hidden"
                    >
                      <div className="h-full rounded-full bg-warning" style={{ width: `${progresso}%` }} />
                    </div>
                  </>
                )}
                {!inStock && (
                  <p className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5" aria-hidden="true" />
                    Sem estoque no momento
                  </p>
                )}
              </div>
              <div className="relative">
                <Button
                  onClick={() => onPurchase(reward)}
                  disabled={!canAfford || !inStock || resgateEmAndamento || isOffline}
                  loading={canAfford && inStock && !isOffline && isPurchasing}
                  loadingText="Resgatando…"
                  aria-describedby={isOffline || !inStock || bloqueadoSemSaldo || coinsLoading ? motivoId : undefined}
                  className={cn(
                    "w-full h-14 rounded-2xl font-semibold uppercase tracking-wide text-xs shadow-lg transition-all duration-300 relative overflow-hidden",
                    !inStock ? "bg-muted text-muted-foreground cursor-not-allowed" :
                    !canAfford ? "bg-muted text-muted-foreground border border-border" :
                    reward.rarity === "legendary" ? "bg-foreground text-background hover:bg-foreground/90" :
                    reward.rarity === "epic" ? "bg-purple-600 text-on-media hover:bg-purple-700" :
                    "bg-primary text-primary-foreground dark:text-background hover:scale-[1.02] active:scale-95"
                  )}
                >
                   <div className="absolute inset-0 bg-gradient-to-r from-border to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                   <span className="relative z-10 flex items-center justify-center gap-2">
                     {isOffline ? "Sem conexão" : !inStock ? "Esgotado" : coinsLoading ? "Verificando saldo" : "Resgatar"}
                     {canAfford && inStock && !isOffline && <Zap className="w-3 h-3 fill-current" />}
                   </span>
                </Button>
              </div>
           </div>
         </CardContent>
       </Card>
     </motion.div>
   );
 });
