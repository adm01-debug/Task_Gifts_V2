import { motion, AnimatePresence } from "framer-motion";
import { WifiOff, RefreshCw } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/**
 * Aviso unico de conexao (etapa 88). Antes existiam dois: esta faixa no topo e
 * uma pilula "Sem conexao" da NetworkStatusBar por cima dela, com dois avisos
 * por leitor de tela. Ficou a faixa, que diz o que fazer e permite reconectar;
 * a pilula continua para "conexao lenta" e "carregando"..
 */
export function OfflineIndicator() {
  const { isOffline, wasOffline, isOnline, resetWasOffline } = useOnlineStatus();
  const [isRetrying, setIsRetrying] = useState(false);

  // Um aviso so: a faixa e persistente enquanto offline, e o toast de "voltou".
  useEffect(() => {
    if (wasOffline && isOnline) {
      toast.success("Conexão restaurada! Resgates, kudos e check-in voltaram.", {
        duration: 3000,
        id: "online-toast",
      });
      resetWasOffline();
    }
  }, [wasOffline, isOnline, resetWasOffline]);

  const handleRetry = useCallback(async () => {
    setIsRetrying(true);

    // Try to fetch a small resource to check connectivity
    try {
      await fetch("/favicon.ico", { cache: "no-store" });
      // If successful, the online event will trigger automatically
    } catch {
      toast.error("A conexão ainda está fora do ar", {
        description: "Verifique a rede e tente de novo.",
        duration: 3000,
      });
    } finally {
      setIsRetrying(false);
    }
  }, []);

  return (
    <AnimatePresence>
      {isOffline && (
        <motion.div
          initial={{ opacity: 0, y: -60 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -60 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          // O banner aparece sozinho, sem ação do usuário: sem role/aria-live
          // o leitor de tela não avisa que o app ficou offline.
          role="alert"
          aria-live="assertive"
          className="fixed top-0 left-0 right-0 z-toast"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <div className="bg-gradient-to-r from-warning/95 via-warning to-warning/95 backdrop-blur-md border-b border-warning-foreground/20 shadow-lg">
            <div className="container max-w-7xl mx-auto py-3 px-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1">
                  <div className="flex-shrink-0 w-10 h-10 rounded-full bg-warning-foreground/15 flex items-center justify-center">
                    <WifiOff className="w-5 h-5 text-warning-foreground" aria-hidden />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-semibold text-warning-foreground">
                      Modo offline
                    </span>
                    {/* Anexo A2: o aviso unico precisa dizer o que espera a
                        conexao — antes a pessoa so descobria tentando. */}
                    <span className="text-xs text-warning-foreground/80">
                      Você continua navegando. Resgates, kudos e check-in ficam bloqueados até a conexão voltar.
                    </span>
                    <span className="text-xs font-medium text-warning-foreground/90 mt-0.5">
                      Nada pendente é enviado sozinho: conclua estas ações quando reconectar.
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleRetry}
                    disabled={isRetrying}
                    aria-label="Reconectar"
                    className="h-9 px-3 bg-warning-foreground/10 hover:bg-warning-foreground/20 text-warning-foreground border-0"
                  >
                    <RefreshCw className={`w-4 h-4 ${isRetrying ? "animate-spin" : ""}`} aria-hidden />
                    <span className="ml-1">Reconectar</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
