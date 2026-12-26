import * as SheetPrimitive from "@radix-ui/react-dialog";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";
import { useOverlayHistory } from "@/hooks/useOverlayHistory";
import { CloseButton } from "@/components/ui/close-button";
import { FocusTrap } from "@/components/accessibility/FocusTrap";

interface SheetRaizProps extends React.ComponentPropsWithoutRef<typeof SheetPrimitive.Root> {
  /** Desliga o Voltar do sistema fechando a folha. */
  fecharNoVoltar?: boolean;
}

const Sheet = ({ open, defaultOpen, onOpenChange, fecharNoVoltar = true, ...props }: SheetRaizProps) => {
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

  return <SheetPrimitive.Root open={open} defaultOpen={defaultOpen} onOpenChange={fecharNoVoltar ? mudar : onOpenChange} {...props} />;
};

const SheetTrigger = SheetPrimitive.Trigger;

const SheetClose = SheetPrimitive.Close;

const SheetPortal = SheetPrimitive.Portal;

const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Overlay
    className={cn(
      "fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
    ref={ref}
  />
));
SheetOverlay.displayName = SheetPrimitive.Overlay.displayName;

const sheetVariants = cva(
  "fixed z-50 gap-4 bg-background p-6 shadow-lg transition ease-in-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:duration-300 data-[state=open]:duration-300",
  {
    variants: {
      side: {
        // max-h + overflow: sem isso um sheet alto (menu "Mais", filtros) passa
        // da viewport no celular e o conteúdo final fica inalcançável.
        top: "inset-x-0 top-0 max-h-[85dvh] overflow-y-auto overscroll-contain border-b data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top",
        bottom:
          "inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto overscroll-contain border-t pb-[max(1.5rem,env(safe-area-inset-bottom))] data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
        left: "inset-y-0 left-0 h-full w-3/4 border-r data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left sm:max-w-sm",
        right:
          "inset-y-0 right-0 h-full w-3/4  border-l data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right sm:max-w-sm",
      },
    },
    defaultVariants: {
      side: "right",
    },
  },
);

interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content>,
    VariantProps<typeof sheetVariants> {}

const SheetContent = React.forwardRef<React.ElementRef<typeof SheetPrimitive.Content>, SheetContentProps>(
  ({ side = "right", className, children, ...props }, ref) => (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Content ref={ref} className={cn(sheetVariants({ side }), className)} {...props}>
        {/* O X fica DENTRO do trap. Fora dele o Tab nunca chegava nesse botao:
            o FocusTrap so cicla entre os focaveis do proprio container e, no
            ultimo, chama preventDefault() e volta ao primeiro
            (FocusTrap.tsx:40-44 e 95-110). Quem navega so de teclado via o X no
            canto da folha e nao alcancava — folha sem rodape de Cancelar so
            saia pelo Esc, que nao esta escrito em lugar nenhum (WCAG 2.1.1).
            O `absolute` continua ancorado no Content: o div do trap nao cria
            bloco de contencao (nao e posicionado nem transformado). */}
        <FocusTrap>
          <SheetPrimitive.Close asChild>
            <CloseButton className="absolute right-3 top-3" />
          </SheetPrimitive.Close>
          {children}
        </FocusTrap>
      </SheetPrimitive.Content>
    </SheetPortal>
  ),
);
SheetContent.displayName = SheetPrimitive.Content.displayName;

const SheetHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-2 text-center sm:text-left", className)} {...props} />
);
SheetHeader.displayName = "SheetHeader";

const SheetFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", className)} {...props} />
);
SheetFooter.displayName = "SheetFooter";

const SheetTitle = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title ref={ref} className={cn("text-lg font-semibold text-foreground", className)} {...props} />
));
SheetTitle.displayName = SheetPrimitive.Title.displayName;

const SheetDescription = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Description ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props} />
));
SheetDescription.displayName = SheetPrimitive.Description.displayName;

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
};
