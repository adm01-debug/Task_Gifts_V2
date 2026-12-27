import { memo, ReactNode, useCallback, useRef } from "react";
import { useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, LucideIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { useScrollHeader } from "@/hooks/useScrollHeader";
import { useSwipeBack } from "@/hooks/useSwipeBack";
import { PullToRefresh } from "./PullToRefresh";
import { MobileHidingHeader } from "./MobileHidingHeader";
import { useHapticFeedback } from "@/hooks/useHaptics";
import { useSmartBack } from "@/hooks/useNavigationHelpers";
import { BackLink } from "@/components/navigation/BackLink";

interface MobilePageLayoutProps {
  children: ReactNode;
  title: string;
  icon?: LucideIcon;
  /** Custom header background gradient */
  headerGradient?: string;
  /** Show back button (default: true) */
  showBackButton?: boolean;
  /** Fallback quando nao ha historico interno (deep link); padrao "/" */
  backPath?: string;
  /** Right side actions */
  headerActions?: ReactNode;
  /** Additional className for main content */
  className?: string;
  /** Subtitle text */
  subtitle?: string;
  /** Enable swipe-back gesture */
  enableSwipeBack?: boolean;
}

/**
 * MobilePageLayout - Consistent mobile layout wrapper
 * Ensures every page has proper navigation on mobile
 */
export const MobilePageLayout = memo(function MobilePageLayout({
  children,
  title,
  icon: Icon,
  headerGradient,
  showBackButton = true,
  backPath,
  headerActions,
  className,
  subtitle,
  enableSwipeBack = true,
}: MobilePageLayoutProps) {
  const _location = useLocation();
  const haptic = useHapticFeedback();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const isScrolled = useScrollHeader(10);
  const containerRef = useRef<HTMLDivElement>(null);

  // Prefere o historico interno quando existe; backPath vira fallback para
  // quem entrou direto (deep link/e-mail/push) e nao tem para onde voltar.
  const { goBack } = useSmartBack(backPath ?? "/");

  const handleBack = () => {
    haptic.trigger("light");
    goBack();
  };

  const handleRefresh = useCallback(async () => {
    haptic.trigger("success");
    await queryClient.invalidateQueries({ refetchType: "active" });
  }, [haptic, queryClient]);

  // Swipe-back gesture support
  const { containerRef: swipeRef, isSwiping, progress } = useSwipeBack({
    onNavigate: handleBack,
    disabled: !enableSwipeBack || !showBackButton,
  });

  // On desktop, just render children with minimal wrapper
  if (!isMobile) {
    return <>{children}</>;
  }

  return (
    <div
      ref={(no) => {
        // Dois refs no mesmo no: o local (usado pelo componente) e o do hook
        // de swipe (que registra os listeners). So um deles era ligado antes,
        // entao o hook nunca escutava nada.
        containerRef.current = no;
        swipeRef.current = no;
      }}
      className="min-h-dvh bg-background pb-[calc(5rem+env(safe-area-inset-bottom))]"
    >
      {/* Swipe back indicator */}
      <AnimatePresence>
        {isSwiping && (
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: progress, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="fixed left-2 top-1/2 -translate-y-1/2 z-50 w-10 h-10 rounded-full bg-primary/90 flex items-center justify-center shadow-lg"
          >
            <ChevronLeft className="w-6 h-6 text-primary-foreground" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Page overlay during swipe */}
      {isSwiping && (
        <motion.div
          className="fixed inset-0 bg-black/5 z-30 pointer-events-none"
          style={{ opacity: progress * 0.5 }}
        />
      )}

      {/* Header fixo: esconde ao rolar para baixo e volta ao rolar para cima.
          fixed (e nao sticky): a pagina pode renderizar MobileHeader (PageShell) e este
          cabecalho; sticky com offset do outro nao funciona. */}
      <MobileHidingHeader
        position="fixed"
        threshold={10}
        surfaceClassName={cn(
          headerGradient || "bg-background/80 backdrop-blur-2xl border-b border-border/30 shadow-sm",
          isScrolled && "shadow-md bg-background/95"
        )}
        className={cn(headerGradient && "text-white")}
      >
        <div className="flex items-center justify-between h-16 px-4 gap-2">
          {/* Left: Back button */}
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {showBackButton ? (
              <BackLink
                to={backPath ?? "/"}
                compacto
                onBack={handleBack}
                className={cn(
                  "flex-shrink-0 justify-center px-0 rounded-xl transition-all duration-200",
                  headerGradient
                    ? "bg-white/10 text-white hover:bg-white/20 active:bg-white/30"
                    : "bg-muted/50 hover:bg-muted active:bg-muted/80 border border-border/50"
                )}
              />
            ) : (
              <div className="w-10 flex-shrink-0" />
            )}
            
            {/* Title with optional icon */}
            <div className="flex items-center gap-3 min-w-0">
              {Icon && (
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm transition-all",
                  headerGradient 
                    ? "bg-white/20" 
                    : "bg-primary/10 text-primary border border-primary/20"
                )}>
                  <Icon className={cn(
                    "w-5 h-5",
                    headerGradient ? "text-white" : "text-primary"
                  )} />
                </div>
              )}
              <div className="min-w-0">
                <motion.h1 
                  className="font-bold text-lg tracking-tight truncate"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                >
                  {title}
                </motion.h1>
                {subtitle && (
                  <p className={cn(
                    "text-xs truncate",
                    headerGradient ? "text-white/70" : "text-muted-foreground"
                  )}>
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right: Custom actions */}
          <div className="flex items-center gap-1 flex-shrink-0">
            {headerActions}
          </div>
        </div>
      </MobileHidingHeader>

      {/* Main Content with swipe transform and PullToRefresh */}
      <PullToRefresh onRefresh={handleRefresh}>
        {/* div, nao main: este layout vive dentro do <main> do PageShell. */}
        <motion.div 
          // pt-16 (h-16 do header fixo): antes o conteudo da primeira tela
          // ficava por baixo do cabecalho no mobile.
          className={cn("relative pt-16", className)}
          style={{
            transform: isSwiping ? `translateX(${progress * 30}px)` : 'translateX(0)',
            transition: isSwiping ? 'none' : 'transform 0.2s ease-out'
          }}
        >
          {children}
        </motion.div>
      </PullToRefresh>

      {/* Barra inferior e FAB vêm de MobileGlobalComponents (src/App.tsx:201),
          montado uma única vez para todo o app. */}
    </div>
  );
});

export default MobilePageLayout;
