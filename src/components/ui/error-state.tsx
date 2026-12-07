import { forwardRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertOctagon, Home, Lock, RefreshCw, Search, ShieldAlert, WifiOff } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Estado unico de erro/detalhe (etapa 88 do PLANO-200-ETAPAS): mesmo layout para
// falha de carregamento, 404, sem acesso, offline e estouro inesperado de tela.
export type ErrorStateVariant = "error" | "not-found" | "forbidden" | "offline" | "crash";

interface ErrorStateProps {
  variant?: ErrorStateVariant;
  title: string;
  /** Causa em linguagem simples: o que aconteceu e o que fazer. */
  description?: ReactNode;
  /** Valor copiavel (endereco tentado, codigo do erro). */
  detail?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  /** Destino do botao secundario; padrao: inicio. */
  /** Destino do botao secundario; sem ele, nao aparece botao de saida. */
  homeTo?: string;
  homeLabel?: string;
  /** Recurso extra entre a descricao e as acoes (ex.: sugestoes). */
  children?: ReactNode;
  className?: string;
  compact?: boolean;
  /**
   * Anexo A11: nivel do titulo. So a tela de 404 usa "h1" — ela e a unica
   * pagina inteira sem outro titulo; nos demais estados o "h2" mantem a
   * hierarquia dentro da tela que ja tem o seu h1.
   */
  tituloComo?: "h1" | "h2";
}

const ICONE: Record<ErrorStateVariant, LucideIcon> = {
  error: AlertOctagon,
  "not-found": Search,
  forbidden: Lock,
  offline: WifiOff,
  crash: ShieldAlert,
};

export const ErrorState = forwardRef<HTMLDivElement, ErrorStateProps>(function ErrorState(
  {
    variant = "error",
    title,
    description,
    detail,
    onRetry,
    retryLabel = "Tentar novamente",
    homeTo,
    homeLabel = "Ir para o início",
    children,
    className,
    compact = false,
    tituloComo: Titulo = "h2",
  },
  ref,
) {
  const Icon = ICONE[variant];

  return (
    <div
      ref={ref}
      data-testid="error-state"
      data-variant={variant}
      role={variant === "crash" ? "alert" : "status"}
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "py-8 px-4" : "min-h-[60vh] px-4 py-12",
        className,
      )}
    >
      <div
        aria-hidden
        className={cn(
          "mb-4 flex items-center justify-center rounded-full bg-destructive/10",
          compact ? "h-12 w-12" : "h-20 w-20",
        )}
      >
        <Icon className={cn("text-destructive", compact ? "h-6 w-6" : "h-9 w-9")} />
      </div>

      <Titulo className={cn("font-semibold text-foreground", compact ? "text-lg" : "text-2xl")}>{title}</Titulo>

      {description && (
        <p className="mt-2 max-w-md text-sm text-muted-foreground">{description}</p>
      )}

      {detail && (
        <p className="mt-3 max-w-md break-all font-mono text-caption text-muted-foreground">{detail}</p>
      )}

      {children}

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        {onRetry && (
          <Button onClick={onRetry} variant="default" className="gap-2">
            <RefreshCw className="h-4 w-4" aria-hidden />
            {retryLabel}
          </Button>
        )}
        {homeTo && (
          <Button asChild variant="outline" className="gap-2">
            <Link to={homeTo}>
              <Home className="h-4 w-4" aria-hidden />
              {homeLabel}
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
});
