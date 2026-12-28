import { useTheme } from "next-themes";
import { Toaster as Sonner, toast as sonnerToast, type ExternalToast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      // Etapa 67: um unico sistema de avisos; acima da barra inferior (68px +
      // margem + safe-area) para nenhuma mensagem ficar escondida.
      position="top-center"
      offset="max(env(safe-area-inset-top), 12px)"
      mobileOffset={{ top: "max(env(safe-area-inset-top), 12px)" }}
      visibleToasts={3}
      closeButton
      containerAriaLabel="Notificações"
      toastOptions={{
        // O padrao do Sonner e "Close toast", em ingles.
        closeButtonAriaLabel: "Fechar notificação",
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          // Etapa 77: o X do aviso usa o mesmo botao de fechar do resto do app.
          // Anexo A68: o X so aparecia ao passar o mouse (padrao do Sonner),
          // inalcancavel no celular e por teclado. Fica sempre visivel.
          closeButton:
            "group-[.toast]:bg-background group-[.toast]:text-foreground group-[.toast]:border-border !opacity-100 !pointer-events-auto",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
        duration: 3000,
      }}
      {...props}
    />
  );
};

export { Toaster };

/**
 * Etapa 77: o app tinha dois sistemas de aviso (Radix e Sonner) e mensagens
 * apareciam em lugares diferentes. O Sonner e o unico; esta funcao aceita o
 * formato antigo (`{ title, description, variant }`) em um lugar so.
 */
export type ToastTone = "success" | "error" | "warning" | "info";
export type ToastOptions = ExternalToast & {
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** `destructive` continua sendo aceito como alias de `error`. */
  variant?: "default" | "destructive" | ToastTone;
};

const TOM_DA_VARIANTE = {
  default: null,
  destructive: "error",
  error: "error",
  success: "success",
  warning: "warning",
  info: "info",
} as const;

const comTom = {
  error: (mensagem: React.ReactNode, opcoes?: ExternalToast) =>
    sonnerToast.error(mensagem, { duration: 6000, ...opcoes }),
  success: (mensagem: React.ReactNode, opcoes?: ExternalToast) => sonnerToast.success(mensagem, opcoes),
  warning: (mensagem: React.ReactNode, opcoes?: ExternalToast) => sonnerToast.warning(mensagem, opcoes),
  info: (mensagem: React.ReactNode, opcoes?: ExternalToast) => sonnerToast.info(mensagem, opcoes),
};

type OpcoesDeAviso = {
  title?: React.ReactNode;
  description?: React.ReactNode;
  variant?: "default" | "destructive" | ToastTone;
} & ExternalToast;

function avisar(opcoes: OpcoesDeAviso | React.ReactNode): string | number {
  if (typeof opcoes !== "object" || opcoes === null) return sonnerToast(opcoes);
  const { title, description, variant, ...resto } = opcoes as OpcoesDeAviso;
  const mensagem = title ?? description ?? "";
  const extras: ExternalToast = { ...resto, description: title && description ? description : undefined };
  const tom = TOM_DA_VARIANTE[(variant ?? "default") as keyof typeof TOM_DA_VARIANTE];
  return tom ? comTom[tom](mensagem, extras) : sonnerToast(mensagem, extras);
}

export const toast = Object.assign(avisar, comTom, {
  loading: sonnerToast.loading,
  promise: sonnerToast.promise,
  dismiss: sonnerToast.dismiss,
  custom: sonnerToast.custom,
});
