import { ErrorBoundary, FallbackProps } from "react-error-boundary";
import { ErrorState } from "@/components/ui/error-state";
import { Button } from "@/components/ui/button";
import { RefreshCcw, Home, ChevronDown, ChevronUp, DownloadCloud, WifiOff } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { logger } from "@/services/loggingService";
import { erroDeChunk } from "@/lib/lazyWithRetry";
import { descricaoDoCrash, encurtarCodigo, reportarErro } from "@/lib/reportError";
import { envDeExecucao } from "@/lib/envDeExecucao";

function CodigoDeSuporte({ codigo }: { codigo: string | null }) {
  const [copiado, setCopiado] = useState(false);
  if (!codigo) return null;
  return (
    <div className="flex items-center justify-center gap-2 mt-3">
      <span className="text-xs text-muted-foreground">Código para o suporte:</span>
      <code className="text-xs font-mono px-2 py-1 rounded-md bg-muted/60 select-all">{codigo}</code>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(codigo).then(
            () => setCopiado(true),
            () => setCopiado(false),
          );
        }}
        className="text-xs underline text-muted-foreground hover:text-foreground"
      >
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}

function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const navigate = useNavigate();
  const [showDetails, setShowDetails] = useState(false);
  const [codigo, setCodigo] = useState<string | null>(null);
  // O `onError` do react-error-boundary roda no componentDidCatch, DEPOIS de
  // comitar o fallback: o id calculado la nunca apareceria aqui. A captura
  // acontece neste effect, com trava de ref — o StrictMode invoca effect duas
  // vezes em dev e sem a trava o mesmo erro viraria dois eventos.
  const jaEnviado = useRef(false);
  useEffect(() => {
    if (jaEnviado.current) return;
    jaEnviado.current = true;
    // Falha de chunk nao e bug: e deploy novo por baixo da aba aberta e a tela
    // de "atualizar" ja resolve. Vira ruido no Sentry.
    if (erroDeChunk(error)) return;
    const id = reportarErro(error, { origem: "global" });
    setCodigo(id ? encurtarCodigo(id) : null);
  }, [error]);

  // Falha de chunk = o deploy mudou os arquivos por baixo da aba aberta. Nada
  // foi "notificado" a ninguem: a saida e recarregar para pegar a versao nova.
  if (erroDeChunk(error)) {
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4 font-sans">
        <div className="max-w-md w-full glass p-8 rounded-3xl border border-border/40 text-center space-y-6 shadow-2xl">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
            {offline ? (
              <WifiOff className="w-10 h-10 text-muted-foreground" />
            ) : (
              <DownloadCloud className="w-10 h-10 text-primary" />
            )}
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              {offline ? "Sem conexão" : "Nova versão disponível"}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {offline
                ? "Você está offline. Assim que a conexão voltar, tente de novo."
                : "Uma atualização foi publicada. Atualize para continuar de onde parou."}
            </p>
          </div>
          <div className="flex flex-col gap-3 pt-2">
            <Button
              onClick={() => {
                if (!offline) window.location.reload();
                resetErrorBoundary();
              }}
              className="rounded-xl h-12 text-base font-semibold"
            >
              <RefreshCcw className="mr-2 h-5 w-5" />
              {offline ? "Tentar de novo" : "Atualizar agora"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                navigate("/");
                resetErrorBoundary();
              }}
              className="rounded-xl h-12 text-base font-medium border-border/50 hover:bg-muted"
            >
              <Home className="mr-2 h-5 w-5" />
              Ir para início
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorState
      variant="crash"
      title="Algo deu errado"
      description={descricaoDoCrash(codigo)}
      onRetry={resetErrorBoundary}
      homeTo="/"
      homeLabel="Ir para início"
      className="min-h-screen"
    >
      <CodigoDeSuporte codigo={codigo} />
      {/* Mensagem crua do erro so em dev: para o colaborador e ruido (e pode
          carregar dado tecnico que nao interessa a ele). */}
      {envDeExecucao().dev && (
        <div className="mt-2">
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="text-xs text-muted-foreground flex items-center justify-center mx-auto hover:text-muted-foreground transition-colors"
          >
            {showDetails ? <ChevronUp className="w-3 h-3 mr-1" /> : <ChevronDown className="w-3 h-3 mr-1" />}
            {showDetails ? "Ocultar detalhes" : "Detalhes técnicos (dev)"}
          </button>

          {showDetails && (
            <div className="mt-4 p-4 bg-muted/50 rounded-xl text-left overflow-auto max-h-40 border border-border/20 backdrop-blur-sm">
              <code className="text-caption text-destructive break-words font-mono">
                {error instanceof Error ? error.message : String(error)}
              </code>
            </div>
          )}
        </div>
      )}
    </ErrorState>
  );
}

export function GlobalErrorBoundary({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  return (
    <ErrorBoundary
      FallbackComponent={ErrorFallback}
      // Sem isto o fallback de erro fica preso na tela: o usuário navega para
      // outra rota e continua vendo "Algo deu errado" da rota anterior.
      resetKeys={[location.pathname]}
      // Etapa 192: o envio ao Sentry e o codigo de suporte sao feitos dentro do
      // fallback (com trava de envio unico). Aqui so fica o log local — o
      // `logger.error` chama `captureException` por conta propria e, junto com o
      // fallback, contava o MESMO crash duas vezes no Sentry.
      onError={(error, info) => {
        logger.warn("GlobalErrorBoundary caught an error", "GlobalErrorBoundary", {
          erro: error instanceof Error ? error.message : String(error),
          componentStack: info.componentStack,
        });
      }}
    >
      {children}
    </ErrorBoundary>
  );
}
