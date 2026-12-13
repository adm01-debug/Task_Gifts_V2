import { useState } from "react";
import { History, MessageSquarePlus, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  ITEM_STATUS_LABEL,
  PLAN_STATUS_LABEL,
  type ActionPlanUpdate,
} from "@/services/actionPlansService";

const TIPO_LABEL: Record<string, string> = {
  item: "Ação",
  status: "Status do plano",
  progress: "Progresso",
  comment: "Andamento",
};

function rotulo(valor: string | null): string {
  if (!valor) return "";
  const comoItem = ITEM_STATUS_LABEL[valor as keyof typeof ITEM_STATUS_LABEL];
  if (comoItem) return comoItem;
  const comoPlano = PLAN_STATUS_LABEL[valor as keyof typeof PLAN_STATUS_LABEL];
  if (comoPlano) return comoPlano;
  return valor;
}

function dataLegivel(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export interface ActionPlanUpdatesTimelineProps {
  updates: ActionPlanUpdate[];
  isLoading?: boolean;
  canComment?: boolean;
  isSaving?: boolean;
  onAddComment?: (comment: string) => void;
}

/**
 * Histórico de andamento do plano de ação.
 *
 * Lê `action_plan_updates`, que existia no banco desde a criação dos planos 5W2H mas não tinha
 * nenhuma camada lendo nem gravando — o plano não guardava rastro de quem mudou o quê.
 */
export function ActionPlanUpdatesTimeline({
  updates,
  isLoading = false,
  canComment = false,
  isSaving = false,
  onAddComment,
}: ActionPlanUpdatesTimelineProps) {
  const [texto, setTexto] = useState("");
  const limpo = texto.trim();

  function enviar() {
    if (!limpo) return;
    onAddComment?.(limpo);
    setTexto("");
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="h-4 w-4 text-muted-foreground" aria-hidden />
          Histórico do plano
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {canComment && (
          <form
            className="space-y-2"
            onSubmit={(evento) => {
              evento.preventDefault();
              enviar();
            }}
          >
            <Textarea
              value={texto}
              onChange={(evento) => setTexto(evento.target.value)}
              placeholder="Registre o que andou neste plano: reunião, ação concluída, impedimento..."
              aria-label="Andamento do plano"
              maxLength={2000}
              rows={3}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">{texto.length}/2000 caracteres</p>
              <Button type="submit" size="sm" disabled={isSaving || !limpo}>
                <Send className="mr-1 h-3.5 w-3.5" aria-hidden />
                {isSaving ? "Registrando..." : "Registrar andamento"}
              </Button>
            </div>
          </form>
        )}

        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : updates.length === 0 ? (
          <EmptyState
            variant="no-data"
            icon={MessageSquarePlus}
            title="Nenhum andamento registrado"
            description={
              canComment
                ? "Mude a situação de uma ação ou escreva o primeiro andamento acima."
                : "Quando o responsável atualizar o plano, o rastro aparece aqui."
            }
            compact
          />
        ) : (
          <ol className="space-y-3">
            {updates.map((update) => {
              const anterior = rotulo(update.old_value);
              const novo = rotulo(update.new_value);
              return (
                <li key={update.id} className="border-l-2 border-border pl-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-foreground">
                      {TIPO_LABEL[update.update_type] ?? update.update_type}
                    </span>
                    <time dateTime={update.created_at}>{dataLegivel(update.created_at)}</time>
                  </div>
                  {(anterior || novo) && (
                    <p className="mt-1 text-sm">
                      {anterior && <span className="text-muted-foreground">{anterior} → </span>}
                      <span className="font-medium">{novo || "—"}</span>
                    </p>
                  )}
                  {update.comment && (
                    <p className="mt-1 whitespace-pre-line text-sm text-foreground/90">
                      {update.comment}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
