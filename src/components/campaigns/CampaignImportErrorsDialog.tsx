import { AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useCampaignImportRows } from "@/hooks/useCampaignImports";
import type { CampaignImport } from "@/services/campaignImportService";

export interface CampaignImportErrorsDialogProps {
  /** Lote cujas linhas serão inspecionadas; `null` mantém o diálogo fechado. */
  lote: CampaignImport | null;
  onOpenChange: (open: boolean) => void;
}

function formatarValor(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * Mostra as linhas que a importação recusou, com o motivo de cada uma.
 * Sem isso o histórico dizia "N com erro" e o gestor não tinha como corrigir
 * o arquivo, porque não sabia quais linhas falharam.
 */
export function CampaignImportErrorsDialog({ lote, onOpenChange }: CampaignImportErrorsDialogProps) {
  const { data: linhas, isLoading, error } = useCampaignImportRows(lote?.id ?? null, true);

  return (
    <Dialog open={lote !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Linhas recusadas</DialogTitle>
          <DialogDescription>
            {lote
              ? `${lote.file_name} · ${lote.error_rows} linha(s) fora do lote aplicado`
              : "Linhas recusadas na importação."}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Spinner className="h-4 w-4" />
            Carregando linhas…
          </div>
        ) : error ? (
          <p className="py-6 text-sm text-destructive">
            Não foi possível carregar as linhas deste lote.
          </p>
        ) : !linhas || linhas.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">
            Nenhuma linha recusada neste lote.
          </p>
        ) : (
          <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto">
            {linhas.map((linha) => (
              <li key={linha.id} className="flex items-start gap-3 py-3">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-warning-strong"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium">
                    Linha {linha.row_number} · {linha.seller_identifier || "sem identificador"}
                    {linha.amount ? ` · ${formatarValor(linha.amount)}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {linha.error_reason || "Sem motivo registrado."}
                  </p>
                  {linha.reference_date ? (
                    <p className="text-xs text-muted-foreground">
                      Referência: {new Date(linha.reference_date).toLocaleDateString("pt-BR")}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
