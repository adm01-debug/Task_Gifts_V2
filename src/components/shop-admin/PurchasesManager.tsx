import { useEffect, useState, useMemo, forwardRef } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle,
  XCircle,
  Clock,
  Truck,
  ShoppingCart,
  ShieldAlert,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PEDIDOS_POR_PAGINA, useAdminPurchaseCounts, useAdminPurchases } from "@/hooks/useShop";
import { ErrorState } from "@/components/ui/error-state";
import { shopService, type PurchaseStatus, type ShopPurchase } from "@/services/shopService";
import { PurchaseGovernanceDialog } from "./PurchaseGovernanceDialog";
import { RISK_LEVEL_CONFIG, type RiskLevel } from "@/lib/purchaseRisk";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { formatNumber } from "@/lib/format";
import { EmptyState } from "@/components/ui/empty-state";

type AdminPurchase = ShopPurchase & { profile?: { display_name: string; email: string } };

/**
 * A compra sai de `pending` para `approved` com duas aprovações quando a análise
 * de risco exige: a primeira grava `first_approver_id` e mantém o status. Mostrar
 * só "Pendente" esconde que já houve uma aprovação.
 */
const awaitingSecondApproval = (purchase: Pick<ShopPurchase, "status" | "requires_dual_approval" | "first_approver_id">) =>
  purchase.status === "pending" &&
  Boolean(purchase.requires_dual_approval) &&
  Boolean(purchase.first_approver_id);

const FILTROS: { id: PurchaseStatus | undefined; label: string }[] = [
  { id: undefined, label: "Todos" },
  { id: "pending", label: "Pendentes" },
  { id: "approved", label: "Aprovados" },
  { id: "delivered", label: "Entregues" },
  { id: "cancelled", label: "Cancelados" },
];

export const PurchasesManager = forwardRef<HTMLDivElement>(function PurchasesManager(_, ref) {
  const [filtro, setFiltro] = useState<PurchaseStatus | undefined>(undefined);
  const {
    data: purchases,
    isLoading,
    isError,
    isPlaceholderData,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useAdminPurchases(filtro);
  const { data: contagem } = useAdminPurchaseCounts();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const statusConfig = useMemo(() => ({
    pending: {
      label: "Pendente",
      variant: "warning" as const,
      icon: <Clock className="w-4 h-4" />,
    },
    approved: {
      label: "Aprovado",
      variant: "info" as const,
      icon: <CheckCircle className="w-4 h-4" />,
    },
    delivered: {
      label: "Entregue",
      variant: "success" as const,
      icon: <Truck className="w-4 h-4" />,
    },
    cancelled: {
      label: "Cancelado",
      variant: "danger" as const,
      icon: <XCircle className="w-4 h-4" />,
    },
  } as Record<PurchaseStatus, { label: string; variant: "warning" | "info" | "success" | "danger"; icon: React.ReactNode }>), []);

  const selectedPurchase = useMemo(
    () => (purchases as AdminPurchase[] | undefined)?.find((p) => p.id === selectedId) ?? null,
    [purchases, selectedId]
  );

  // Aprovado ou estornado sob um filtro, o pedido sai da lista: encerra a
  // seleção, senão o diálogo reabriria sozinho se ele voltasse a aparecer.
  useEffect(() => {
    if (selectedId && purchases && !selectedPurchase) setSelectedId(null);
  }, [selectedId, purchases, selectedPurchase]);

  const pendingCount = contagem?.pendentes ?? 0;

  const filtrar = (status: PurchaseStatus | undefined) => {
    // O pedido aberto pode nao existir no outro filtro e reabriria sozinho depois.
    setSelectedId(null);
    setFiltro(status);
  };

  if (isLoading) {
    return <div ref={ref} className="text-center py-8">Carregando pedidos...</div>;
  }

  return (
    <div ref={ref} className="space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">
          Pedidos{contagem ? ` (${formatNumber(contagem.total)})` : ""}
        </h2>
        {pendingCount > 0 && (
          <Badge variant="destructive">{pendingCount} pendente(s)</Badge>
        )}
      </div>

      <div role="group" aria-label="Filtrar pedidos por status" className="flex flex-wrap gap-2">
        {FILTROS.map((opcao) => (
          <Button
            key={opcao.label}
            size="sm"
            variant={filtro === opcao.id ? "default" : "outline"}
            aria-pressed={filtro === opcao.id}
            onClick={() => filtrar(opcao.id)}
          >
            {opcao.label}
          </Button>
        ))}
      </div>

      {isError && !purchases ? (
        <ErrorState
          variant="error"
          compact
          title="Falha ao carregar os pedidos"
          description="Não foi possível buscar os pedidos agora."
          onRetry={() => { void refetch(); }}
        />
      ) : purchases?.length === 0 && !isPlaceholderData ? (
        <EmptyState
          icon={ShoppingCart}
          {...(filtro
            ? { variant: "no-results" as const, title: "Nenhum pedido com esse status", description: "Volte à lista completa para ver os demais pedidos.", action: { label: "Ver todos os pedidos", onClick: () => filtrar(undefined) } }
            : { title: "Nenhum pedido realizado ainda", description: "Os resgates feitos na loja aparecem aqui para aprovação." })}
        />
      ) : (
        <div className="space-y-3" aria-busy={isPlaceholderData}>
          {purchases?.map((purchase, index) => {
            const config = statusConfig[purchase.status];

            return (
              <motion.div
                key={purchase.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: (index % PEDIDOS_POR_PAGINA) * 0.02 }}
              >
                <Card
                  className={`${
                    purchase.status === "pending" ? "border-warning/40" : ""
                  }`}
                >
                  <CardContent className="py-4">
                      {awaitingSecondApproval(purchase) && (
                        <p className="mb-3 flex items-center gap-1.5 text-xs font-medium text-warning-strong">
                          <Clock className="w-3.5 h-3.5" />
                          Aguardando 2ª aprovação — primeira aprovação registrada
                        </p>
                      )}
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center text-xl">
                          {purchase.reward
                            ? shopService.getCategoryConfig(purchase.reward.category).icon
                            : "🎁"}
                        </div>
                        <div>
                          <div className="font-medium">
                            {purchase.reward?.name || "Recompensa"}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            <span className="font-medium">
                              {purchase.profile?.display_name ||
                                purchase.profile?.email ||
                                "Usuário"}
                            </span>
                            {" • "}
                            {format(
                              new Date(purchase.created_at),
                              "dd/MM/yyyy HH:mm",
                              { locale: ptBR }
                            )}
                          </div>
                          <div className="text-sm">
                            <span className="text-warning-strong font-medium">
                              🪙 {formatNumber(purchase.total_coins)} moedas
                            </span>
                            {purchase.quantity > 1 && (
                              <span className="text-muted-foreground">
                                {" "}
                                (x{purchase.quantity})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Badge variant={config.variant}>
                          {config.icon}
                          <span className="ml-1">{config.label}</span>
                        </Badge>

                        {purchase.risk_level && (
                          <Badge
                            variant="outline"
                            className={cn("border", RISK_LEVEL_CONFIG[purchase.risk_level as RiskLevel].badgeClass)}
                          >
                            Risco {RISK_LEVEL_CONFIG[purchase.risk_level as RiskLevel].label} · {purchase.risk_score ?? 0}
                          </Badge>
                        )}

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedId(purchase.id)}
                        >
                          <ShieldAlert className="w-4 h-4 mr-2" />
                          Revisar
                        </Button>
                      </div>
                    </div>

                    {purchase.notes && (
                      <div className="mt-2 text-sm text-muted-foreground bg-muted p-2 rounded">
                        📝 {purchase.notes}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {hasNextPage && !isPlaceholderData && (
        <div className="flex flex-col items-center gap-2">
          {isFetchNextPageError && (
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar mais pedidos.</p>
          )}
          <Button variant="outline" disabled={isFetchingNextPage} onClick={() => { void fetchNextPage(); }}>
            {isFetchingNextPage ? "Carregando…" : "Carregar mais"}
          </Button>
        </div>
      )}

      <PurchaseGovernanceDialog
        purchase={selectedPurchase}
        open={Boolean(selectedId)}
        onOpenChange={(open) => !open && setSelectedId(null)}
      />
    </div>
  );
});
