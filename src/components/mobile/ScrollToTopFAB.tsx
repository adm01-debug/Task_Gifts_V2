import { memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { useScrollDirection } from "@/hooks/useScrollDirection";
import { useHapticFeedback } from "@/hooks/useHaptics";
import { comportamentoDeRolagem } from "@/lib/motionPreference";

interface ScrollToTopFABProps {
  className?: string;
  /** Scroll position threshold to show button (default: 400) */
  threshold?: number;
  /** Area que realmente rola, quando a pagina rola dentro de um div. */
  container?: HTMLElement | null;
}

export const ScrollToTopFAB = memo(function ScrollToTopFAB({
  className,
  threshold = 400,
  container = null,
}: ScrollToTopFABProps) {
  const { scrollY } = useScrollDirection({ container });
  const haptic = useHapticFeedback();
  
  const isVisible = scrollY > threshold;

  const scrollToTop = () => {
    haptic.buttonPress();
    // Mesmo alvo que o hook observa: sem isso o botao rolaria a janela (parada)
    // e a area interna continuaria onde estava.
    const behavior = comportamentoDeRolagem();
    if (container) {
      container.scrollTo({ top: 0, behavior });
    } else {
      window.scrollTo({ top: 0, behavior });
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.button
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 20 }}
          whileTap={{ scale: 0.9 }}
          onClick={scrollToTop}
          className={cn(
            "fixed right-4 z-40",
            "w-12 h-12 rounded-full",
            "bg-primary text-primary-foreground dark:text-background",
            "shadow-lg shadow-primary/30",
            "flex items-center justify-center",
            "touch-manipulation",
            "bottom-[calc(5rem+env(safe-area-inset-bottom))]", // Above bottom nav
            className
          )}
          aria-label="Voltar ao topo"
        >
          <ArrowUp className="w-5 h-5" />
        </motion.button>
      )}
    </AnimatePresence>
  );
});
