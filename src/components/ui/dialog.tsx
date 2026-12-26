import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";

import { cn } from "@/lib/utils";
import { useOverlayHistory } from "@/hooks/useOverlayHistory";
import { CloseButton } from "@/components/ui/close-button";
import { FocusTrap } from "@/components/accessibility/FocusTrap";

interface DialogContentProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  /** Esconde o X quando a saida esta bloqueada por uma acao em andamento. */
  showClose?: boolean;
  /** Recuo do corpo rolavel. O `className` fica na moldura; usar p-0 aqui quando o conteudo pinta o proprio fundo. */
  bodyClassName?: string;
  /** Classes do FocusTrap — layout de coluna com o corpo rolando (ex.: AI Coach). */
  trapClassName?: string;
  /**
   * Etapa 90: tres larguras e so. `sm` = confirmacao curta, `md` = formulario
   * comum (padrao), `lg` = conteudo denso (tabela, painel, editor).
   */
  size?: LarguraDeModal;
}

/** Unicas larguras de modal — ver `docs/auditoria-design/PLANO-150.md` (E090). */
const LARGURAS_DE_MODAL = {
  sm: "max-w-[400px]",
  md: "max-w-lg",
  lg: "max-w-3xl",
} as const;

type LarguraDeModal = keyof typeof LARGURAS_DE_MODAL;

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

// Radix 1.3 nao expoe RefAttributes em ComponentPropsWithRef, entao
// React.ElementRef cai em `never` e qualquer ref repassado por
// forwardRef quebra o typecheck. O Content renderiza um div, entao o
// tipo concreto e HTMLDivElement.
const DialogContent = React.forwardRef<HTMLDivElement, DialogContentProps>(
  ({ className, children, showClose = true, bodyClassName, trapClassName, size = "md", ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        // Etapa 76: o teto fica no proprio no (overflow-hidden) e so o corpo rola —
        // se o no rolasse, o X (absolute) sairia da tela em modal longo. Header e
        // footer ficam fixos no topo/base; `min-h-0` deixa o corpo encolher.
        "fixed left-[50%] top-[50%] z-50 flex max-h-[calc(100dvh-2rem)] w-full translate-x-[-50%] translate-y-[-50%] flex-col overflow-hidden overscroll-contain border bg-background shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg",
        LARGURAS_DE_MODAL[size],
        className,
      )}
      {...props}
    >
      {/* O trap envolve o X e o corpo. Antes ele ficava so em volta de `children`
          e o X era irmao: o Tab nunca chegava nele, porque o FocusTrap cicla
          apenas entre os focaveis do proprio container e, no ultimo, chama
          preventDefault() e volta ao primeiro (FocusTrap.tsx:40-44 e 95-110).
          Quem navega so de teclado via o X no canto do modal e nao alcancava;
          modal sem rodape de Cancelar so saia pelo Esc, que nao esta escrito em
          lugar nenhum (WCAG 2.1.1). O `contents` (display: contents) e de
          proposito: o div do trap sai do layout, entao o X segue `absolute` em
          relacao ao Content e so o corpo rola — o arranjo da etapa 76, que
          mantem o X na tela em modal longo. */}
      <FocusTrap className="contents" initialFocus="[data-autofocus],input:not([type='hidden']),textarea,select">
      {showClose && (
        <DialogPrimitive.Close asChild>
          <CloseButton className="absolute right-3 top-3 z-10" />
        </DialogPrimitive.Close>
      )}
      <div
        // pb-6 devolve o respiro de baixo quando o modal nao tem rodape; com
        // rodape o proprio rodape ja cuida do espaco (data-dialog-footer).
        className={cn(
          "min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-6 pb-6 has-[[data-dialog-footer]]:pb-0",
          bodyClassName,
        )}
        style={{ scrollPaddingBlock: "1.5rem" }}
        // Etapa 162: com o teclado virtual aberto o campo focado pode ficar atras
        // do rodape; trazer para a area visivel evita digitar as cegas.
        onFocusCapture={(evento) => {
          const alvo = evento.target as HTMLElement | null;
          if (!alvo || !/^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)) return;
          try {
            alvo.scrollIntoView?.({ block: "nearest" });
          } catch {
            // jsdom/ambientes sem scroll real: sem efeito, nada a fazer.
          }
        }}
      >
        {/* Mesmo espacamento de antes: o FocusTrap subiu, o wrapper visual fica. */}
        <div className={cn("space-y-4", trapClassName)}>{children}</div>
      </div>
      </FocusTrap>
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
    data-dialog-footer
    className={cn(
      // Etapa 162: o rodape do formulario fica preso na base do corpo rolavel.
      // Sem isto, em celular baixo (ou com o teclado aberto) Salvar/Cancelar
      // saiam da tela e o formulario "nao tinha" botao. `env(safe-area-inset-bottom)`
      // cobre o indicador de gesto do aparelho. Sem margem negativa: o corpo rola
      // na vertical, e margem negativa na horizontal criaria rolagem lateral.
      "sticky bottom-0 z-raised mt-4 flex flex-col-reverse gap-2 border-t bg-background pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end",
      className,
    )}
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
