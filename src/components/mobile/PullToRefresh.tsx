 import { useState, ReactNode, useRef } from "react";
 import { motion } from "framer-motion";
 import { AlertCircle, Check, RefreshCw } from "lucide-react";
import { useHapticFeedback } from "@/hooks/useHaptics";
import { useAtualizacao } from "./useAtualizacao";
import { Spinner } from "@/components/ui/spinner";

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: ReactNode;
  disabled?: boolean;
}

export const PullToRefresh = ({ onRefresh, children, disabled }: PullToRefreshProps) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Puxar e não saber o que aconteceu (sem rede, servidor fora) era o pior
  // caso: o indicador só sumia. Agora o resultado fica visível por um instante
  // e a falha oferece "tentar de novo" (etapa 57).
  const [pullDistance, setPullDistance] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
   const startY = useRef(0);
   const haptic = useHapticFeedback();
  const MAX_PULL = 80;
  const THRESHOLD = 60;

  const handleTouchStart = (e: React.TouchEvent) => {
    if (disabled || isRefreshing || window.scrollY > 0) return;
    startY.current = e.touches[0].pageY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (disabled || isRefreshing || window.scrollY > 0) return;
    
    const currentY = e.touches[0].pageY;
     const diff = currentY - startY.current;
     
     if (diff > 0) {
       // Add some resistance
       const pull = Math.min(MAX_PULL, diff * 0.4);
       
       if (pull >= THRESHOLD && pullDistance < THRESHOLD) {
         haptic.trigger("selection");
       }
       
       setPullDistance(pull);
       
       if (pull > 5 && e.cancelable) {
         e.preventDefault();
       }
     }
  };

  const { estado, atualizar, limparTemporizador } = useAtualizacao({ onRefresh, setPullDistance, haptic, threshold: THRESHOLD });

  const handleTouchEnd = async () => {
     if (pullDistance >= THRESHOLD) {
       await atualizar();
     } else {
       setPullDistance(0);
     }
  };

  return (
    <div 
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative overflow-hidden"
    >
      {/* Confirmação/erro: fica visível mesmo com o dedo já fora da tela. */}
      {estado !== "idle" && (
        <div
          role="status"
          aria-live="polite"
          className="absolute top-2 left-0 right-0 z-50 flex justify-center pointer-events-none"
        >
          <div
            className={`pointer-events-auto flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium shadow-md ${
              estado === "sucesso"
                ? "bg-background text-foreground"
                : "border-destructive/40 bg-destructive/10 text-destructive"
            }`}
          >
            {estado === "sucesso" ? (
              <Check className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" aria-hidden />
            )}
            <span>{estado === "sucesso" ? "Atualizado agora" : "Falha ao atualizar"}</span>
            {estado === "falha" && (
              <button type="button" onClick={() => void atualizar()} className="underline underline-offset-2">
                Tentar de novo
              </button>
            )}
          </div>
        </div>
      )}

      <motion.div
        className="absolute top-0 left-0 right-0 flex justify-center items-center pointer-events-none z-50"
        style={{ height: pullDistance }}
        animate={{ height: pullDistance }}
      >
        <div className="bg-background border shadow-md rounded-full p-2 flex items-center justify-center">
          {isRefreshing ? (
            <Spinner className="w-5 h-5 text-primary" />
          ) : (
            <motion.div
              style={{ 
                opacity: pullDistance / THRESHOLD 
              }}
            >
              <RefreshCw className="w-5 h-5 text-primary" />
            </motion.div>
          )}
        </div>
      </motion.div>
      
      <motion.div
        animate={{ y: pullDistance }}
        transition={isRefreshing ? { type: "spring", bounce: 0 } : { type: "tween" }}
      >
        {children}
      </motion.div>
    </div>
  );
};