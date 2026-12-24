import { memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Wifi, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNetworkPendingIndicator } from "@/hooks/useNetworkStatus";

interface NetworkStatusBarProps {
  className?: string;
  /** Position of the bar */
  position?: "top" | "bottom";
}

/**
 * NetworkStatusBar - Shows network status and pending requests
 */
export const NetworkStatusBar = memo(function NetworkStatusBar({
  className,
  position = "top",
}: NetworkStatusBarProps) {
  const { isPending, isSlow, isOnline, shouldShow } = useNetworkPendingIndicator();

  // Offline tem um aviso só: a faixa do OfflineIndicator, que explica e deixa
  // reconectar. Aqui fica o que ela não cobre (etapa 88).
  const getMessage = () => {
    if (!isOnline) return null;
    if (isSlow) return { icon: Wifi, text: "Conexão lenta", color: "bg-warning" };
    if (isPending) return { icon: Loader2, text: "Carregando…", color: "bg-primary" };
    return null;
  };

  const status = getMessage();

  return (
    <AnimatePresence>
      {shouldShow && status && (
        <motion.div
          initial={{ opacity: 0, y: position === "top" ? -20 : 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: position === "top" ? -20 : 20 }}
          className={cn(
            "fixed top-0 left-0 right-0 flex justify-center pointer-events-none",
            // Abaixo da faixa offline (z-toast): as duas ficam no topo e hoje a
            // pilula cobria o texto do aviso.
            "z-toast",
            position === "top" ? "top-0 pt-safe-top" : "bottom-0 pb-safe-bottom",
            className
          )}
          role="status"
          aria-live="polite"
        >
          <motion.div
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full",
              "text-white text-sm font-medium shadow-lg",
              "m-2",
              status.color
            )}
          >
            <status.icon 
              aria-hidden
              className={cn(
                "w-4 h-4",
                isPending && isOnline && "animate-spin"
              )} 
            />
            <span>{status.text}</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
