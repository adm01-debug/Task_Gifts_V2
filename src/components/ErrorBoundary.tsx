import { Component, ErrorInfo, ReactNode } from "react";
import { logger } from "@/services/loggingService";
import { ErrorState } from "@/components/ui/error-state";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    logger.error("ErrorBoundary caught an error", "ErrorBoundary", {
      error: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
    });
    this.setState({ errorInfo });
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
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
            description="Encontramos um problema inesperado. Nossa equipe foi notificada."
            onRetry={this.handleRetry}
            homeTo="/"
            homeLabel="Ir para início"
            className="max-w-md"
          />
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
