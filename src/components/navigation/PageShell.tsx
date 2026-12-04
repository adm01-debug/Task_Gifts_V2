 import { memo, ReactNode, useCallback } from "react";
 import { useIsMobile } from "@/hooks/use-mobile";
import { useLocation } from "react-router-dom";
import { GlobalBreadcrumbs } from "./GlobalBreadcrumbs";
import { CopiarLink } from "./CopiarLink";
import { DesktopBackButton } from "./DesktopBackButton";
import { BackLink } from "./BackLink";
import { MobileHeader } from "../MobileHeader";
import { TopLoadingBar } from "./TopLoadingBar";
import { cn } from "@/lib/utils";
import { mainNavItems } from "../mobile/MobileBottomNav";
 import { PullToRefresh } from "../mobile/PullToRefresh";
 import { useQueryClient } from "@tanstack/react-query";
 import { useHapticFeedback } from "@/hooks/useHaptics";

interface PageShellProps {
  children: ReactNode;
  /** Page title displayed in header and for accessibility */
  title: string;
  /** Subtitle displayed under the title */
  subtitle?: string;
  /** Icon displayed next to title in header */
  icon?: React.ReactNode;
  /** Additional class for the content wrapper */
  className?: string;
  /** Override fallback path for back button */
  backFallback?: string;
  /** Path for back button */
  backPath?: string;
  /** Hide the back button */
  hideBackButton?: boolean;
  /** Hide breadcrumbs */
  hideBreadcrumbs?: boolean;
  /** Hide the entire header section */
  hideHeader?: boolean;
  /** Voltar da propria tela (ex.: fechar um visualizador aberto por URL). */
  onBack?: () => void;
}

/**
 * PageShell - Consistent page wrapper for all level 2+ pages
 * 
 * Provides:
 * - Desktop back button (auto-hidden on root)
 * - Breadcrumbs navigation
 * - Focus management on mount
 * - Consistent padding
 */
export const PageShell = memo(function PageShell({
  children,
   title = "Página",
   subtitle,
   icon,
   className,
   backFallback = "/",
   backPath,
   onBack,
   hideBackButton = false,
   hideBreadcrumbs = false,
   hideHeader = false,
 }: PageShellProps) {
  const isMobile = useIsMobile();
  const location = useLocation();
  // Fora das abas o MobileHeader ja mostra Voltar (mesma regra, mesmo manifesto).
  const rotaComVoltarProprio = !mainNavItems.some((item) => item.path === location.pathname);

  // A rolagem (salvar e restaurar so no Voltar) fica no App, em um unico
  // lugar: aqui o hook desmontava a cada troca de rota e zerava o topo.

   const queryClient = useQueryClient();
   const haptic = useHapticFeedback();
 
   const handleRefresh = useCallback(async () => {
     haptic.trigger("light");
     // Só as queries ativas (as que a rota atual usa): invalidar o cache
     // inteiro refazia chamadas de outras telas sem ninguém ver o resultado,
     // gastando rede e bateria. O erro sobe para o PullToRefresh mostrar.
     await queryClient.invalidateQueries({ refetchType: "active" });
   }, [queryClient, haptic]);
 
   const content = (
     <div className={cn("min-h-screen", className)}>
       <TopLoadingBar />
       
       {isMobile && !hideHeader && <MobileHeader title={title} backFallback={backPath || backFallback} onBack={onBack} />}
 
         {!hideHeader && (
          <header className={cn(
            "px-6 md:px-12 border-b border-border/30 shadow-xl shadow-black/5",
            // No celular o MobileHeader ja e o unico elemento fixo do topo; o titulo rola com o conteudo.
            isMobile
              ? "py-4 mb-4"
              : "pt-8 pb-8 mb-8 sticky top-0 z-20 transition-all duration-500 bg-background/60 backdrop-blur-2xl"
          )}>
            <div className="max-w-7xl mx-auto w-full">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  {!isMobile && !hideBackButton && (
                    <DesktopBackButton fallbackPath={backPath || backFallback} onBack={onBack} />
                  )}
                  <div className="flex flex-col">
                    {!isMobile && !hideBreadcrumbs && <GlobalBreadcrumbs className="mb-3 opacity-70" />}
                    {/* Celular: a trilha vira um link compacto para o nivel de cima,
                        acima do titulo. Alvo de toque do BackLink e >= 44px.
                        Fica desligado quando a tela ja tem Voltar (o MobileHeader
                        mostra um em toda rota que nao e aba; duas setas iguais
                        na mesma tela confundem). */}
                    {isMobile && !hideBreadcrumbs && !hideBackButton && !rotaComVoltarProprio && (
                      <BackLink className="mb-2 -ml-3 w-fit" />
                    )}
                    <div className="flex items-center gap-4">
                      {icon && (
                        <div className="p-3 rounded-2xl bg-primary/10 text-primary shadow-glow-sm ring-1 ring-primary/30 backdrop-blur-md">
                          {icon}
                        </div>
                      )}
                      <h1 className="text-3xl md:text-5xl font-black tracking-tight text-foreground leading-none drop-shadow-sm">
                        {title}
                      </h1>
                    </div>
                    {subtitle && (
                      <p className="text-base md:text-lg text-muted-foreground mt-3 max-w-3xl leading-relaxed opacity-90 font-medium">
                        {subtitle}
                      </p>
                    )}
                  </div>
                </div>
                {/* Link da tela com o estado atual na URL (aba, filtros, item aberto). */}
                <div className="shrink-0 self-end lg:self-center">
                  <CopiarLink />
                </div>
              </div>
            </div>
          </header>
        )}
 
       {/* Content */}
       <main id="main-content" className="focus:outline-none" tabIndex={-1}>
         {children}
       </main>
     </div>
   );
 
   // O App ja envolve cada rota em PageTransition; embrulhar aqui de novo
  // duplicava a animacao (0,5 s no Voltar). So o pull-to-refresh e local.
  return isMobile ? <PullToRefresh onRefresh={handleRefresh}>{content}</PullToRefresh> : content;
});
