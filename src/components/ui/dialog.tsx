import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";

import { cn } from "@/lib/utils";
import { useOverlayHistory } from "@/hooks/useOverlayHistory";
import { CloseButton } from "@/components/ui/close-button";

interface DialogContentProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  /** Esconde o X quando a saida esta bloqueada por uma acao em andamento. */
  showClose?: boolean;
}

interface DialogRaizProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Root> {
  /** Desliga o Voltar do sistema fechando o dialogo (fluxo que nao e overlay de pagina). */
  fecharNoVoltar?: boolean;
}

// Fechar pelo Voltar do sistema (Android/gesto) sem sair da pagina.
const Dialog = ({ open, defaultOpen, onOpenChange, fecharNoVoltar = true, ...props }: DialogRaizProps) => {
  const [abertoInterno, setAbertoInterno] = React.useState(defaultOpen ?? false);
  const aberto = open ?? abertoInterno;

  const mudar = React.useCallback(
    (valor: boolean) => {
      setAbertoInterno(valor);
      onOpenChange?.(valor);
    },
    [onOpenChange],
  );

  useOverlayHistory(aberto, () => mudar(false));

  return <DialogPrimitive.Root open={open} defaultOpen={defaultOpen} onOpenChange={fecharNoVoltar ? mudar : onOpenChange} {...props} />;
};

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(({ className, children, showClose = true, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        // Etapa 76: o teto fica no proprio no (overflow-hidden) e so o corpo rola —
        // se o no rolasse, o X (absolute) sairia da tela em modal longo. Header e
        // footer ficam fixos no topo/base; `min-h-0` deixa o corpo encolher.
        "fixed left-[50%] top-[50%] z-50 flex max-h-[calc(100dvh-2rem)] w-full max-w-lg translate-x-[-50%] translate-y-[-50%] flex-col overflow-hidden overscroll-contain border bg-background shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg",
        className,
      )}
      {...props}
    >
      {showClose && (
        <DialogPrimitive.Close asChild>
          <CloseButton className="absolute right-3 top-3 z-10" />
        </DialogPrimitive.Close>
      )}
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-6"
        style={{ scrollPaddingBlock: "1.5rem" }}
      >
        {children}
      </div>
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-1.5 pr-9 text-left", className)} {...props} />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("mt-4 flex flex-col-reverse gap-2 pb-6 sm:flex-row sm:justify-end sm:space-x-2", className)}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-none tracking-tight", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props} />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
