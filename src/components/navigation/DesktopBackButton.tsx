import { memo } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
 import { useSmartBack } from "@/hooks/useNavigationHelpers";
 import { useHapticFeedback } from "@/hooks/useHaptics";
import { cn } from "@/lib/utils";
import { routeConfig, useParentRoute } from "./GlobalBreadcrumbs";

interface DesktopBackButtonProps {
  className?: string;
  /** Override the fallback path when no history exists */
  fallbackPath?: string;
  /** Label shown next to the arrow */
  label?: string;
  /** Voltar da propria tela (ex.: fechar modulo aberto por ?modulo=). */
  onBack?: () => void;
}

/**
 * DesktopBackButton - Contextual back navigation for desktop pages
 * Only renders on pages that are not the root dashboard
 */
export const DesktopBackButton = memo(function DesktopBackButton({
  className,
  fallbackPath,
  label,
  onBack,
}: DesktopBackButtonProps) {
  const location = useLocation();
  // Pagina filha: o botao nomeia o destino ("Voltar para Marketplace").
  const pai = useParentRoute(location.pathname);
  const destino = fallbackPath ?? pai?.parent ?? "/";
  // Destino explicito da pagina que coincide com o pai herdado nao perde o nome.
  const nomeDoDestino = pai && pai.parent === destino ? pai.label : routeConfig[destino]?.label;
  const rotulo = label ?? (nomeDoDestino && nomeDoDestino !== "Dashboard" ? `Voltar para ${nomeDoDestino}` : "Voltar");
   const { goBack } = useSmartBack(destino);
   const haptic = useHapticFeedback();
 
   const handleClick = () => {
     haptic.buttonPress();
     if (onBack) onBack();
     else goBack();
   };

  // Don't show on root/dashboard
  if (location.pathname === "/") {
    return null;
  }

  return (
    <motion.button
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
       onClick={handleClick}
      className={cn(
        "inline-flex items-center gap-2 px-3 py-2 rounded-lg",
        "text-sm font-medium text-muted-foreground",
        "hover:text-foreground hover:bg-muted/60",
        "active:bg-muted/80 transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
      aria-label={rotulo}
      title={`${rotulo} (G B)`}
    >
      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
      <span>{rotulo}</span>
    </motion.button>
  );
});
