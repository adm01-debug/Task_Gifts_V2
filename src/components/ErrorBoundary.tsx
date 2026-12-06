import { Component, ErrorInfo, ReactNode } from "react";
import { logger } from "@/services/loggingService";
import { ErrorState } from "@/components/ui/error-state";
import { descricaoDoCrash, encurtarCodigo, reportarErro } from "@/lib/reportError";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  /** Codigo curto de suporte (id do evento no Sentry), quando o envio esta ativo. */
  codigo: string | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    codigo: null,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Etapa 192: um erro = um evento no Sentry (o reportarErro devolve o id). O
    // loggingService ja faz `captureException` por conta propria; chamar os dois
    // contava o mesmo crash duas vezes.
    this.setState({ errorInfo, codigo: reportarErro(error, {
      origem: "raiz",
      componentStack: errorInfo.componentStack,
    }) });
  }
  private handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null, codigo: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
          <ErrorState
            variant="crash"
            title="Algo deu errado"
            description={descricaoDoCrash(this.state.codigo ? encurtarCodigo(this.state.codigo) : null)}
            onRetry={this.handleRetry}
            homeTo="/"
            homeLabel="Ir para início"
            className="max-w-md"
          >
            {this.state.codigo && (
              <div className="flex items-center justify-center gap-2 mt-3">
                <span className="text-xs text-muted-foreground">Código para o suporte:</span>
                <code className="text-xs font-mono px-2 py-1 rounded-md bg-muted/60 select-all">
                  {encurtarCodigo(this.state.codigo)}
                </code>
              </div>
            )}
          </ErrorState>
          {process.env.NODE_ENV === "development" && this.state.error && (
            <details className="fixed bottom-4 left-4 right-4 text-left p-4 bg-muted rounded-lg">
              <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
                Detalhes técnicos (dev)
              </summary>
              <pre className="mt-2 text-xs overflow-auto max-h-40 text-destructive">
                {this.state.error.toString()}
                {this.state.errorInfo?.componentStack}
              </pre>
            </details>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
