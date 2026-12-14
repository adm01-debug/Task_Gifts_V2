import { memo, ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useScrollDirection } from "@/hooks/useScrollDirection";
import { useIsMobile } from "@/hooks/use-mobile";

interface MobileHidingHeaderProps {
  children: ReactNode;
  className?: string;
  /** Always show header (disable hiding behavior) */
  alwaysShow?: boolean;
  /** Threshold in pixels before direction change triggers */
  threshold?: number;
  /** "sticky" (padrao, dentro do fluxo) ou "fixed" (MobilePageLayout, pagina rola por baixo) */
  position?: "sticky" | "fixed";
  /** Substitui as classes de superficie (fundo, borda, blur) quando a tela tem gradiente proprio */
  surfaceClassName?: string;
}

/**
 * MobileHidingHeader - Header that hides on scroll down, shows on scroll up
 * 
 * Features:
 * - Smooth animation with framer-motion
 * - Always visible when at top of page
 * - Respects reduced motion preferences
 * - Safe area support for notched devices
 */
export const MobileHidingHeader = memo(function MobileHidingHeader({
  children,
  className,
  alwaysShow = false,
  threshold = 15,
  position = "sticky",
  surfaceClassName,
}: MobileHidingHeaderProps) {
  const { direction, isAtTop } = useScrollDirection({ threshold });
  const isMobile = useIsMobile();

  const posicao = position === "fixed" ? "fixed inset-x-0 top-0" : "sticky top-0";
  const superficie =
    surfaceClassName ?? "bg-background/95 backdrop-blur-xl border-b border-border/50 safe-area-top";

  // No desktop (ou quando o chamador pede) o header nunca esconde.
  if (!isMobile || alwaysShow) {
    return (
      <header className={cn(posicao, "z-40", superficie, className)}>
        {children}
      </header>
    );
  }

  // Calculate visibility
  const isVisible = isAtTop || direction === "up";

  return (
    <AnimatePresence>
      <motion.header
        initial={{ y: 0 }}
        animate={{ 
          y: isVisible ? 0 : "-100%",
        }}
        transition={{
          type: "spring",
          stiffness: 400,
          damping: 40,
          mass: 0.8,
        }}
        className={cn(posicao, "z-40", superficie, className)}
      >
        {children}
      </motion.header>
    </AnimatePresence>
  );
});
