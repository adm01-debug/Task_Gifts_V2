import * as React from "react";
import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";

import { cn } from "@/lib/utils";
import { useOverlayHistory } from "@/hooks/useOverlayHistory";
import { buttonVariants, type ButtonProps } from "@/components/ui/button";
import { FocusTrap } from "@/components/accessibility/FocusTrap";

interface AlertDialogRaizProps extends React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Root> {
  /** Desliga o Voltar do sistema fechando a confirmacao. */
  fecharNoVoltar?: boolean;
}

const AlertDialog = ({ open, defaultOpen, onOpenChange, fecharNoVoltar = true, ...props }: AlertDialogRaizProps) => {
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

  return <AlertDialogPrimitive.Root open={open} defaultOpen={defaultOpen} onOpenChange={fecharNoVoltar ? mudar : onOpenChange} {...props} />;
};

const AlertDialogTrigger = AlertDialogPrimitive.Trigger;

const AlertDialogPortal = AlertDialogPrimitive.Portal;

const AlertDialogOverlay = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <AlertDialogPrimitive.Overlay
    className={cn(
      "fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
    ref={ref}
  />
));
AlertDialogOverlay.displayName = AlertDialogPrimitive.Overlay.displayName;

const AlertDialogContent = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <AlertDialogPortal>
    <AlertDialogOverlay />
    <AlertDialogPrimitive.Content
      ref={ref}
      className={cn(
        // Etapa 76: mesma regra do dialog — teto no no, rolagem so no corpo.
        "fixed left-[50%] top-[50%] z-50 flex max-h-[calc(100dvh-2rem)] w-full max-w-lg translate-x-[-50%] translate-y-[-50%] flex-col border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] overflow-y-auto overscroll-contain sm:rounded-lg",
        className,
      )}
      {...props}
    >
      {/* AlertDialog: abrir no botao de confirmacao deixaria o Enter repetindo a acao de risco.
          O seletor antigo (`button:not([disabled]):last-of-type`) fazia exatamente isso: no rodape
          o Cancel vem ANTES do Action no DOM (ver ConfirmDialog), entao o `last-of-type` era o botao
          destrutivo e o dialogo abria com o foco em "Excluir". Agora o alvo e o `data-autofocus` que
          o AlertDialogCancel carrega — mesma convencao do dialog.tsx. Sem Cancel no rodape, o
          FocusTrap cai no PRIMEIRO focavel, nunca no ultimo. */}
      <FocusTrap initialFocus="[data-autofocus]">{children}</FocusTrap>
    </AlertDialogPrimitive.Content>
  </AlertDialogPortal>
));
AlertDialogContent.displayName = AlertDialogPrimitive.Content.displayName;

const AlertDialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-2 text-center sm:text-left", className)} {...props} />
);
AlertDialogHeader.displayName = "AlertDialogHeader";

const AlertDialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)} {...props} />
);
AlertDialogFooter.displayName = "AlertDialogFooter";

const AlertDialogTitle = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <AlertDialogPrimitive.Title ref={ref} className={cn("text-lg font-semibold", className)} {...props} />
));
AlertDialogTitle.displayName = AlertDialogPrimitive.Title.displayName;

const AlertDialogDescription = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <AlertDialogPrimitive.Description ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props} />
));
AlertDialogDescription.displayName = AlertDialogPrimitive.Description.displayName;

const AlertDialogAction = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Action>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Action> &
    Pick<ButtonProps, "variant" | "size">
>(({ className, variant, size, ...props }, ref) => (
  <AlertDialogPrimitive.Action
    ref={ref}
    className={cn(buttonVariants({ variant, size }), className)}
    {...props}
  />
));
AlertDialogAction.displayName = AlertDialogPrimitive.Action.displayName;

const AlertDialogCancel = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Cancel>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Cancel>
>(({ className, ...props }, ref) => (
  <AlertDialogPrimitive.Cancel
    ref={ref}
    // Alvo do foco inicial do AlertDialogContent: a saida segura, nunca a acao
    // de risco. Um consumidor que marque outro elemento mais acima no DOM com
    // `data-autofocus` continua ganhando (querySelector pega o primeiro).
    data-autofocus
    className={cn(buttonVariants({ variant: "outline" }), "mt-2 sm:mt-0", className)}
    {...props}
  />
));
AlertDialogCancel.displayName = AlertDialogPrimitive.Cancel.displayName;

export {
  AlertDialog,
  AlertDialogPortal,
  AlertDialogOverlay,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
};
