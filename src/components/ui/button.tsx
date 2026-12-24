import * as React from "react";
import { flushSync } from "react-dom";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { triggerHaptic, type HapticStyle } from "@/hooks/useHaptics";
import { useSoundFeedback } from "@/hooks/useFeedback";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2.5 whitespace-nowrap rounded-xl text-sm font-bold ring-offset-background transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:shadow-[0_0_0_5px_hsl(var(--ring)/0.15)] disabled:bg-muted disabled:text-muted-foreground disabled:border-transparent disabled:shadow-none disabled:active:scale-100 disabled:[&_svg]:opacity-100 [&_svg]:pointer-events-none [&_svg]:size-4.5 [&_svg]:shrink-0 active:scale-[0.96] active:brightness-95",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-md hover:shadow-lg focus-visible:shadow-glow-primary",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm hover:shadow-md focus-visible:ring-destructive",
        outline: "border-2 border-border bg-transparent hover:bg-muted hover:border-primary/50 text-foreground focus-visible:border-primary",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/85 shadow-sm hover:shadow-md focus-visible:shadow-glow-secondary",
        success: "bg-success text-success-foreground hover:bg-success/90 shadow-sm hover:shadow-md focus-visible:ring-success focus-visible:shadow-glow-success",
        warning: "bg-warning text-warning-foreground hover:bg-warning/90 shadow-sm hover:shadow-md focus-visible:ring-warning",
        ghost: "hover:bg-muted hover:text-foreground focus-visible:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline p-0 h-auto focus-visible:ring-0 focus-visible:underline",
        hero: "bg-gradient-to-r from-primary via-accent to-secondary text-white hover:opacity-90 shadow-lg hover:shadow-lg transform hover:scale-[1.02] hover:-translate-y-0.5",
        glass: "backdrop-blur-xl bg-card/40 text-foreground border border-border/60 hover:bg-card/60 hover:border-primary/40",
        glow: "bg-primary/10 text-primary border-2 border-primary/30 hover:bg-primary/20 hover:border-primary/50 hover:shadow-glow-primary",
        premium: "bg-gradient-to-r from-gold via-warning to-gold text-gold-foreground font-bold hover:shadow-glow-primary transform hover:scale-[1.02]",
        subtle: "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground",
      },
      size: {
        default: "h-10 px-4 py-2 pointer-coarse:h-11",
        sm: "h-8 px-3 rounded-md text-xs pointer-coarse:h-11",
        lg: "h-12 px-6 rounded-xl text-base pointer-coarse:h-11",
        xl: "h-12 px-6 rounded-2xl text-lg pointer-coarse:h-11",
        icon: "h-10 w-10 pointer-coarse:h-11 pointer-coarse:w-11",
        "icon-sm": "h-8 w-8 rounded-md pointer-coarse:h-11 pointer-coarse:w-11",
        "icon-lg": "h-12 w-12 rounded-xl pointer-coarse:h-11 pointer-coarse:w-11",
        "icon-xs": "h-8 w-8 rounded pointer-coarse:h-11 pointer-coarse:w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  loadingText?: string;
  /** Motivo do bloqueio; vira tooltip e texto lido pelo leitor de tela. */
  disabledReason?: string;
  haptic?: HapticStyle;
  sound?: "click" | "success" | "error" | "achievement";
}

/** Mede o rotulo final (com o texto de loading) para o botao nao pular de largura. */
function useLarguraEstavel(rotulo: React.ReactNode) {
  const [largura, setLargura] = React.useState<number | undefined>(undefined);
  const medidor = React.useRef<HTMLSpanElement | null>(null);

  React.useLayoutEffect(() => {
    const node = medidor.current;
    if (!node) return;
    // Arredonda para cima: subpixel em fontes variaveis deixava 1 px de salto.
    const medida = Math.ceil(node.getBoundingClientRect().width);
    // Sem fontes carregadas a medida e 0: min-width: 0px so criaria um salto.
    if (medida > 0) setLargura((atual) => (atual === medida ? atual : medida));
  });

  const elemento = (
    <span
      ref={medidor}
      aria-hidden="true"
      className="pointer-events-none invisible absolute whitespace-nowrap"
      style={{ position: "absolute" }}
    >
      {rotulo}
    </span>
  );
  return { largura, elemento };
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, loadingText, disabledReason, haptic, sound, children, disabled, onClick, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const { playSound } = useSoundFeedback();
    // `disabled` tira o foco do botao (e some a referencia do leitor de tela);
    // em carregamento o botao fica inerte mas continua focavel (WCAG 3.3.1/4.1.3).
    const { largura, elemento: medidor } = useLarguraEstavel(loading ? loadingText || children : null);
    const [travado, setTravado] = React.useState(false);
    React.useEffect(() => {
      if (!loading) setTravado(false);
    }, [loading]);
    
    /**
     * O clique ainda não é resultado: a API pode recusar (saldo insuficiente,
     * ação bloqueada). Háptico leve e som só com `haptic`/`sound` explícitos —
     * nunca por variante, senão "Excluir" já soa erro antes de a ação dar certo
     * (etapas 56 e 74). O sucesso vai no onSuccess de quem sabe que deu certo.
     */
    const reagirAoClique = () => {
      const estilo: HapticStyle = haptic && haptic !== "none" ? haptic : size === "xl" ? "medium" : "light";
      triggerHaptic(estilo);
      if (sound) playSound(sound);
    };

    // Com motivo, o botao continua focavel por Tab (aria-disabled em vez de
    // `disabled`): o leitor de tela e o tooltip explicam o bloqueio.
    const idMotivo = React.useId();
    const motivoId = disabledReason && disabled && !loading ? idMotivo : "";
    const comMotivo = (node: React.ReactNode) =>
      motivoId ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              className="inline-flex max-w-full"
              title={disabledReason}
            >
              {node}
            </span>
          </TooltipTrigger>
          {/* Descricao sempre presente: o portal do tooltip so existe aberto. */}
          <span id={motivoId} className="sr-only">
            {disabledReason}
          </span>
          <TooltipContent side="top">{disabledReason}</TooltipContent>
        </Tooltip>
      ) : (
        node
      );

    if (process.env.NODE_ENV !== "production" && asChild && (loading || loadingText)) {
      // `loading` com `asChild` nao tem efeito (o Slot repassa o filho), entao falha
      // em vez de fingir que travou o clique.
      throw new Error("Button: `loading` e `loadingText` nao funcionam com `asChild`.");
    }

    if (asChild) {
      // Slot repassa as props ao filho unico; sem `children` aqui o conteudo do
      // link (ex.: <Button asChild><Link>Ir para o Dashboard</Link></Button>) sumia.
      // O haptico é o mesmo do botão normal e o onClick do filho continua rodando.
      const aoClicarFilho = (e: React.MouseEvent<HTMLButtonElement>) => {
        reagirAoClique();
        if (disabled) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      };
      const link = (
        <Comp
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          aria-disabled={disabled || undefined}
          aria-describedby={motivoId || undefined}
          {...props}
          onClick={aoClicarFilho}
        >
          {children}
        </Comp>
      );
      return comMotivo(link);
    }
    
    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      reagirAoClique();

      if (loading || travado || disabled) {
        // Dois cliques no mesmo quadro nao disparam duas mutacoes: o travamento
        // vale ja no clique seguinte, mesmo se quem chama demora a marcar
        // `loading`. Foca o proprio botao em vez de perder a posicao.
        if (!disabled) flushSync(() => setTravado(true));
        e.preventDefault();
        e.currentTarget.focus?.();
        return;
      }
      onClick?.(e);
    };

    const botao = (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={motivoId ? undefined : disabled}
        aria-disabled={loading || travado || disabled || undefined}
        aria-describedby={motivoId || undefined}
        aria-busy={loading || undefined}
        onClick={handleClick}
        {...props}
        style={largura ? { ...props.style, minWidth: largura, position: "relative" } : props.style}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
            {loadingText || children}
            {medidor}
          </>
        ) : (
          children
        )}
      </Comp>
    );
    return comMotivo(botao);
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
