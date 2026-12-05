import { useRef } from "react";
import { toast } from "sonner";
import { Undo2 } from "lucide-react";

/** Tempo padrao do desfazer (etapa 116): tempo de ler e alcancar o botao. */
export const TEMPO_DESFAZER_MS = 8000;

interface UndoToastOptions {
  message: string;
  undoLabel?: string;
  duration?: number;
  /** Texto do aviso depois do desfazer; padrao "Ação desfeita!". */
  undoneMessage?: string;
  onUndo: () => void | Promise<void>;
  /** Tenta o desfazer de novo direto pelo aviso de erro. */
  onRetry?: () => void | Promise<void>;
}

/**
 * Shows a toast with an undo button for reversible actions
 * 
 * Usage:
 * ```ts
 * showUndoToast({
 *   message: "Duelo cancelado",
 *   onUndo: async () => {
 *     await restoreDuel(duelId);
 *   }
 * });
 * ```
 */
export function showUndoToast({
  message,
  undoLabel = "Desfazer",
  duration = TEMPO_DESFAZER_MS,
  undoneMessage = "Ação desfeita!",
  onUndo,
  onRetry,
}: UndoToastOptions) {
  let undone = false;

  const executar = async () => {
    try {
      await onUndo();
      toast.success(undoneMessage);
    } catch {
      toast.error("Erro ao desfazer ação", {
        duration: TEMPO_DESFAZER_MS,
        action: onRetry ? { label: "Tentar de novo", onClick: () => void onRetry() } : undefined,
      });
    }
  };

  const toastId = toast(message, {
    duration,
    action: {
      label: undoLabel,
      onClick: async () => {
        if (undone) return;
        undone = true;
        await executar();
      },
    },
    // Teclado: o aviso do sonner so foca com atalho; o botao Desfazer precisa
    // estar ao alcance de quem usa Tab.
    onAutoClose: () => {
      undone = true;
    },
    icon: <Undo2 className="w-4 h-4" aria-hidden="true" />,
  });

  return toastId;
}
