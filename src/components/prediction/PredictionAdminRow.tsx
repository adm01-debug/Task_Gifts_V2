import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useQueryClient } from "@tanstack/react-query";
import { useTransitionPredictionMarket, predictionKeys } from "@/hooks/usePredictionMarkets";
import { ADMIN_REJECTION_MESSAGES } from "@/services/predictionMarketService";
import type { PredictionMarketRow } from "@/services/predictionMarketService";
import {
  canPerform,
  describeAction,
  type PredictionAdminAction,
  type PredictionStateView,
} from "@/lib/predictionAdmin";
import { formatNumber } from "@/lib/format";

export interface PredictionAdminRowProps {
  market: PredictionMarketRow;
  onSettle: (market: PredictionMarketRow) => void;
  onDuplicate?: (market: PredictionMarketRow) => void;
}

const STATUS_LABEL: Record<string, string> = {
  draft: "Rascunho",
  open: "Aberto",
  locked: "Travado",
  settled: "Apurado",
  voided: "Anulado",
};

const ACTION_LABEL: Record<PredictionAdminAction, string> = {
  publish: "Publicar",
  lock: "Travar",
  settle: "Apurar",
  void: "Anular",
};

const CONFIRM_TEXT: Record<"publish" | "lock" | "void", string> = {
  publish: "Publicar",
  lock: "Travar",
  void: "Anular",
};

export function PredictionAdminRow({ market, onSettle, onDuplicate }: PredictionAdminRowProps) {
  const transition = useTransitionPredictionMarket();
  const queryClient = useQueryClient();
  const [pendente, setPendente] = useState<"publish" | "lock" | "void" | null>(null);

  const view: PredictionStateView = {
    status: market.status,
    locksAt: market.locks_at,
    optionCount: market.options?.length ?? 0,
    totalPool: market.total_pool,
  };
  // O relogio e lido no clique: Date.now() durante o render e impuro.
  const acoesDisponiveis = () => actions.filter((action) => canPerform(action, view, Date.now()));

  const run = async (action: "publish" | "lock" | "void") => {
    try {
      const result = await transition.mutateAsync({ marketId: market.id, action });
      if (!result.ok) {
        const mensagem = ADMIN_REJECTION_MESSAGES[result.reason ?? ""] ?? "Ação recusada pelo servidor.";
        toast.error(mensagem, {
          description: "O estado do mercado pode ter mudado em outra aba.",
          action: {
            label: "Atualizar",
            onClick: () => void queryClient.invalidateQueries({ queryKey: predictionKeys.all }),
          },
          duration: 8000,
        });
        return;
      }
      const desfecho =
        action === "publish" ? "Mercado publicado" : action === "lock" ? "Mercado travado" : "Mercado anulado";
      toast.success(`${desfecho}: ${market.title}`, {
        description: "Registrado na trilha auditável.",
        duration: 5000,
      });
    } catch {
      toast.error("Não conseguimos aplicar a ação. Nada mudou.", {
        description: "Tente de novo em instantes.",
        action: {
          label: "Atualizar",
          onClick: () => void queryClient.invalidateQueries({ queryKey: predictionKeys.all }),
        },
        duration: 8000,
      });
    }
  };

  const detalhes = `${(market.options ?? []).length} opções · ${market.total_pool.toLocaleString("pt-BR")} moedas no pote.`;

  const actions: PredictionAdminAction[] = ["publish", "lock", "settle", "void"];

  return (
    <Card className="border-border/60 bg-card/60 backdrop-blur">
      <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={market.status === "open" ? "default" : "secondary"}>
              {STATUS_LABEL[market.status] ?? market.status}
            </Badge>
            <p className="truncate font-medium text-foreground">{market.title}</p>
          </div>
          <p className="text-xs text-muted-foreground">
            {(market.options ?? []).length} opções · pote {market.total_pool.toLocaleString("pt-BR")}{" "}
            moedas · taxa {formatNumber(market.rake_bps / 100, 1)}% · trava em{" "}
            {new Date(market.locks_at).toLocaleString("pt-BR")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {acoesDisponiveis().map((action) => (
              <Button
                key={action}
                size="sm"
                variant={action === "void" ? "destructive" : "outline"}
                title={describeAction(action, view)}
                disabled={transition.isPending}
                onClick={() =>
                  action === "settle" ? onSettle(market) : setPendente(action)
                }
              >
                {ACTION_LABEL[action]}
              </Button>
          ))}
          {onDuplicate && (
            <Button
              size="sm"
              variant="ghost"
              title="Criar outro mercado com as mesmas regras e opções"
              onClick={() => onDuplicate(market)}
            >
              <Copy className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Duplicar
            </Button>
          )}
        </div>
      </CardContent>
      <ConfirmDialog
        open={pendente !== null}
        onOpenChange={(aberto) => { if (!aberto) setPendente(null); }}
        title={pendente ? `${ACTION_LABEL[pendente]} "${market.title}"?` : ""}
        description={pendente ? `${describeAction(pendente, view)} ${detalhes}` : ""}
        confirmText={pendente ? CONFIRM_TEXT[pendente] : "Confirmar"}
        variant={pendente === "void" ? "danger" : pendente === "publish" ? "default" : "warning"}
        loading={transition.isPending}
        onConfirm={() => {
          if (!pendente) return;
          const acao = pendente;
          setPendente(null);
          void run(acao);
        }}
        onCancel={() => setPendente(null)}
      />
    </Card>
  );
}