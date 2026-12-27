import { useRef } from "react";
import { toast } from "sonner";
import { Undo2 } from "lucide-react";
import { getErrorMessage } from "@/lib/errorMessages";

/** Tempo padrao do desfazer (etapa 116): tempo de ler e alcancar o botao. */
export const TEMPO_DESFAZER_MS = 8000;

interface UndoToastOptions {
  message: string;
  undoLabel?: string;
  duration?: number;
  /** Texto do aviso depois do desfazer; padrao "Ação desfeita!". */
  undoneMessage?: string;
  onUndo: () => void | Promise<void>;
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
}: UndoToastOptions) {
  let undone = false;

  const executar = async () => {
    try {
      await onUndo();
      toast.success(undoneMessage);
    } catch (erro) {
      // Quando o servidor explica por que não dá para desfazer (ex.: o duelo já
      // mudou), essa explicação substitui o aviso genérico.
      const explicado = erro instanceof Error && erro.message.trim().length > 0;
      toast.error(explicado ? getErrorMessage(erro) : "Erro ao desfazer ação", {
        duration: TEMPO_DESFAZER_MS,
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
