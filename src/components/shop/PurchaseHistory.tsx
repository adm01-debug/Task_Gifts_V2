 import { motion, AnimatePresence } from "framer-motion";
 import { Coins, ShoppingBag, Calendar, CheckCircle2, Clock, Package, AlertCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/lib/format";
 import { Input } from "@/components/ui/input";
 import { useState, useMemo } from "react";
import { PEDIDOS_POR_PAGINA, useUserPurchases } from "@/hooks/useShop";
import { shopService, type ShopPurchase } from "@/services/shopService";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
 import { cn } from "@/lib/utils";
 import { SkeletonPurchaseHistory } from "@/components/ui/skeleton";

const statusConfig = {
   pending: { label: "PENDENTE", color: "bg-warning/10 text-warning-strong border-warning/40", icon: Clock },
   awaiting_second_approval: { label: "Aguardando 2ª aprovação", color: "bg-warning/10 text-warning-strong border-warning/40", icon: Clock },
   approved: { label: "APROVADO", color: "bg-blue-500/20 text-blue-500 border-blue-500/20", icon: CheckCircle2 },
   rejected: { label: "REJEITADO", color: "bg-destructive/10 text-destructive border-destructive/40", icon: AlertCircle },
   delivered: { label: "ENTREGUE", color: "bg-success/10 text-success border-success/40", icon: Package },
   cancelled: { label: "CANCELADO", color: "bg-destructive/10 text-destructive border-destructive/40", icon: AlertCircle },
} as const;

type PurchaseStatusKey = keyof typeof statusConfig;

// O enum do banco hoje só tem pending/approved/delivered/cancelled, mas o
// registro é lido por tipo e um valor novo não pode virar "undefined.label".
// Na dupla aprovação a 1ª grava first_approver_id e o status segue "pending":
// o "aguardando a 2ª" é derivado, não é um valor do enum.
function statusDoPedido(pedido: Pick<ShopPurchase, "status" | "requires_dual_approval" | "first_approver_id">) {
  const chave =
    pedido.status === "pending" && pedido.requires_dual_approval && pedido.first_approver_id
      ? "awaiting_second_approval"
      : pedido.status;
  return statusConfig[chave as PurchaseStatusKey] ?? statusConfig.pending;
}

export function PurchaseHistory() {
  const {
    data: purchases,
    isLoading,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useUserPurchases();
   const [searchTerm, setSearchTerm] = useState("");
 
   const filteredPurchases = useMemo(() => {
     if (!purchases) return [];
     return purchases.filter(p => 
       p.reward?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
       statusDoPedido(p).label.toLowerCase().includes(searchTerm.toLowerCase())
     );
   }, [purchases, searchTerm]);

  if (isLoading) {
     return <SkeletonPurchaseHistory items={5} />;
  }

  // Falha ao buscar mais nao pode apagar o que ja esta na tela.
  if (isError && !purchases) {
    return (
      <Card className="bg-card border-border shadow-lg">
        <CardContent className="p-0">
          <ErrorState
            variant="error"
            compact
            title="Falha ao carregar o histórico"
            description="Não foi possível recuperar seus resgates agora. Eles continuam salvos."
            onRetry={() => { void refetch(); }}
          />
        </CardContent>
      </Card>
    );
  }

  if (!purchases || purchases.length === 0) {
    return (
       <Card className="bg-card border-border shadow-lg">
         <CardContent className="py-20 text-center space-y-4">
           <div className="w-20 h-20 rounded-3xl bg-muted/60 flex items-center justify-center mx-auto ring-1 ring-border">
             <ShoppingBag className="w-10 h-10 text-muted-foreground" />
           </div>
           <EmptyState
             icon={ShoppingBag}
             title="Você ainda não resgatou nada"
             description="Visite a loja e troque seus pontos pelos primeiros brindes."
             action={{ label: "Ver a loja", to: "/loja" }}
           />
        </CardContent>
      </Card>
    );
  }

  return (
     <div className="space-y-6">
       <div className="relative">
         <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
         <Input 
           placeholder="Pesquisar no histórico de resgates…"
           className="h-14 pl-12 bg-muted/50 border-border rounded-2xl font-semibold text-caption tracking-wider uppercase focus:ring-primary/20 transition-all"
           value={searchTerm}
           onChange={(e) => setSearchTerm(e.target.value)}
         />
       </div>
 
       <div className="space-y-4">
         <AnimatePresence mode="popLayout">
           {filteredPurchases.map((purchase, index) => {
             const StatusIcon = statusDoPedido(purchase).icon;
             const categoryConfig = purchase.reward ? shopService.getCategoryConfig(purchase.reward.category) : null;
             
             return (
               <motion.div
                 key={purchase.id}
                 initial={{ opacity: 0, x: -20 }}
                 animate={{ opacity: 1, x: 0 }}
                 exit={{ opacity: 0, scale: 0.95 }}
                 transition={{ delay: (index % PEDIDOS_POR_PAGINA) * 0.05 }}
               >
                 <Card className="group relative overflow-hidden bg-card border-border hover:border-border transition-all duration-300">
                   <div className="absolute inset-0 bg-gradient-to-r from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                   
                   <CardContent className="py-5 px-6">
                     <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                       <div className="flex items-center gap-5">
                         <div className="relative">
                           <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center text-2xl border border-border">
                             {categoryConfig?.icon || "🎁"}
                           </div>
                           <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-lg bg-black border border-border flex items-center justify-center">
                             <StatusIcon className={cn("w-3.5 h-3.5", statusDoPedido(purchase).color.split(' ')[1])} />
                           </div>
                         </div>
                         
                         <div className="space-y-1">
                           <h4 className="font-bold uppercase tracking-tight text-lg text-foreground leading-none">
                             {purchase.reward?.name || "Recompensa sem nome"}
                           </h4>
                           <div className="flex items-center gap-3">
                             <div className="flex items-center gap-1.5 text-caption font-semibold text-muted-foreground uppercase tracking-wider">
                               <Calendar className="w-3 h-3" />
                               {format(new Date(purchase.created_at), "dd MMM yyyy", { locale: ptBR })}
                             </div>
                             <div className="w-1 h-1 rounded-full bg-border" />
                             <div className="flex items-center gap-1.5 text-caption font-semibold text-muted-foreground uppercase tracking-wider">
                               <Clock className="w-3 h-3" />
                               {format(new Date(purchase.created_at), "HH:mm", { locale: ptBR })}
                             </div>
                           </div>
                         </div>
                       </div>
 
                       <div className="flex items-center justify-between md:justify-end gap-6 border-t md:border-t-0 border-border pt-4 md:pt-0">
                         <div className="space-y-1 text-right">
                           <p className="text-caption font-semibold text-muted-foreground uppercase tracking-wider">INVESTIMENTO</p>
                           <div className="flex items-center gap-2 text-warning-strong">
                             <Coins className="w-4 h-4 fill-warning/20" />
                             <span className="text-xl font-bold tracking-wide">{formatNumber(purchase.total_coins)}</span>
                           </div>
                         </div>
 
                         <Badge variant="outline" className={cn(
                           "h-10 px-4 rounded-xl text-caption font-semibold uppercase tracking-wider border-2",
                           statusDoPedido(purchase).color
                         )}>
                           {statusDoPedido(purchase).label}
                         </Badge>
                       </div>
                     </div>
                   </CardContent>
                 </Card>
               </motion.div>
             );
           })}
         </AnimatePresence>
       </div>
 
       {filteredPurchases.length === 0 && searchTerm && (
         <EmptyState
           compact
           variant="no-results"
           title="Nenhum resgate com essa busca"
           description={
             hasNextPage
               ? "A busca cobre só os resgates já carregados. Carregue mais para procurar nos antigos."
               : "Tente o nome do brinde ou o status do pedido."
           }
           action={{ label: "Limpar busca", onClick: () => setSearchTerm("") }}
         />
       )}

       {hasNextPage && (
         <div className="flex flex-col items-center gap-2">
           {isFetchNextPageError && (
             <p role="alert" className="text-sm text-destructive">Não foi possível carregar mais resgates.</p>
           )}
           <Button variant="outline" disabled={isFetchingNextPage} onClick={() => { void fetchNextPage(); }}>
             {isFetchingNextPage ? "Carregando…" : "Carregar mais"}
           </Button>
         </div>
       )}
    </div>
  );
}
