import { Component, ErrorInfo, ReactNode } from "react";
import { logger } from "@/services/loggingService";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { reportarErro } from "@/lib/reportError";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  sectionName?: string;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class SectionErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const { sectionName, onError } = this.props;
    
    logger.warn(
      `Error in section: ${sectionName || 'Unknown'}`,
      'SectionErrorBoundary',
      { error: error.message, componentStack: errorInfo.componentStack }
    );

    // Etapa 192: sem isto o erro de uma secao morria no console e a secao
    // quebrada nunca aparecia no Sentry. Fica aqui, e nao em `logger.error`,
    // porque o loggingService tambem chama `captureException` — os dois juntos
    // contavam o mesmo crash duas vezes.
    reportarErro(error, {
      origem: "secao",
      secao: sectionName,
      componentStack: errorInfo.componentStack,
    });

    onError?.(error, errorInfo);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: undefined });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="p-0">
            <ErrorState
              variant="error"
              compact
              title={
                this.props.sectionName
                  ? `Erro ao carregar ${this.props.sectionName}`
                  : "Algo deu errado"
              }
              description="Ocorreu um erro inesperado nesta seção. As outras partes da tela continuam funcionando."
              onRetry={this.handleRetry}
              homeTo={undefined}
            />
          </CardContent>
        </Card>
      );
    }

    return this.props.children;
  }
}

// Higher-order component for easier wrapping
export function withSectionErrorBoundary<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  sectionName: string
) {
  return function WithErrorBoundary(props: P) {
    return (
      <SectionErrorBoundary sectionName={sectionName}>
        <WrappedComponent {...props} />
      </SectionErrorBoundary>
    );
  };
}
