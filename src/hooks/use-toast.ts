import { toast as sonner, type ExternalToast } from "sonner";
import type { ToastActionElement, ToastProps } from "@/components/ui/toast";

/**
 * Fachada do sistema unico de avisos (Sonner) — etapa 67.
 *
 * O app montava dois Toasters (Radix e Sonner) e usava os dois: mensagens
 * apareciam em estilos/posicoes diferentes e, no celular, podiam ficar atras
 * da barra inferior. Esta funcao mantem a API de objeto ja usada em ~30
 * arquivos e entrega tudo ao Sonner; codigo novo pode importar `toast` de
 * "@/components/ui/sonner" direto.
 */
export type ToastTone = "success" | "error" | "warning" | "info";
export type ToastVariant = "default" | "destructive";

export interface ToastOptions extends ExternalToast {
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** Tom semantico; `destructive` e aceito como alias de `error`. */
  variant?: ToastVariant | ToastTone;
  action?: ExternalToast["action"];
}

function tom(variant?: ToastOptions["variant"]) {
  if (variant === "destructive" || variant === "error") return "error" as const;
  if (variant === "success" || variant === "warning" || variant === "info") return variant;
  return "default" as const;
}

function emitir(opcoes: ToastOptions | string) {
  if (typeof opcoes === "string") return sonner(opcoes);
  const { title, description, variant, ...resto } = opcoes;
  const mensagem = title ?? description ?? "";
  const extras: ExternalToast = {
    ...resto,
    description: title && description ? description : undefined,
  };
  switch (tom(variant)) {
    case "error":
      // erro fica mais tempo (a pessoa precisa ler o motivo)
      return sonner.error(mensagem, { duration: 6000, ...extras });
    case "success":
      return sonner.success(mensagem, extras);
    case "warning":
      return sonner.warning(mensagem, extras);
    case "info":
      return sonner.info(mensagem, extras);
    default:
      return sonner(mensagem, extras);
  }
}

export const toast = Object.assign(emitir, {
  success: sonner.success,
  error: sonner.error,
  warning: sonner.warning,
  info: sonner.info,
  loading: sonner.loading,
  promise: sonner.promise,
  dismiss: sonner.dismiss,
  custom: sonner.custom,
});

export type Toast = ToastProps & { id: string; title?: React.ReactNode; description?: React.ReactNode; action?: ToastActionElement };

/**
 * Compatibilidade com `useToast()` (os ~30 arquivos passaram a usar a fachada):
 * mantem o mesmo objeto e dispensa o hook de estado do Radix.
 */
export function useToast() {
  return { toast, toasts: [] as Toast[], dismiss: sonner.dismiss };
}

export const dismiss = sonner.dismiss;
export type { ToastActionElement, ToastProps };
