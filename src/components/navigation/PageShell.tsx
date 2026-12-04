 import { memo, ReactNode, useEffect, useCallback } from "react";
 import { useIsMobile } from "@/hooks/use-mobile";
import { GlobalBreadcrumbs } from "./GlobalBreadcrumbs";
import { DesktopBackButton } from "./DesktopBackButton";
import { MobileHeader } from "../MobileHeader";
import { PageTransition } from "./PageTransition";
import { TopLoadingBar } from "./TopLoadingBar";
import { cn } from "@/lib/utils";
import { useScrollRestoration } from "@/hooks/useNavigationHelpers";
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
   hideBackButton = false,
   hideBreadcrumbs = false,
   hideHeader = false,
 }: PageShellProps) {
  const isMobile = useIsMobile();

  // Apply scroll restoration to all pages using PageShell
  useScrollRestoration();

  // Focus management: scroll to top on mount for level 2+ pages
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

   const queryClient = useQueryClient();
   const haptic = useHapticFeedback();
 
   const handleRefresh = useCallback(async () => {
     haptic.trigger("light");
     // Invalida todas as queries para recarregar os dados da página
     await queryClient.invalidateQueries();
     haptic.trigger("success");
   }, [queryClient, haptic]);
 
   const content = (
     <div className={cn("min-h-screen", className)}>
       <TopLoadingBar />
       
       {isMobile && !hideHeader && <MobileHeader title={title} backFallback={backPath || backFallback} />}
 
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
                    <DesktopBackButton fallbackPath={backPath || backFallback} />
                  )}
                  <div className="flex flex-col">
                    {!isMobile && !hideBreadcrumbs && <GlobalBreadcrumbs className="mb-3 opacity-70" />}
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
 
   return (
     <PageTransition>
       {isMobile ? (
         <PullToRefresh onRefresh={handleRefresh}>
           {content}
         </PullToRefresh>
       ) : (
         content
       )}
     </PageTransition>
   );
});
