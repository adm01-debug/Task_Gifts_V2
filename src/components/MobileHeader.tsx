import { useState, useCallback } from "react";
 import { Menu, Bell, ChevronLeft } from "lucide-react";
import { motion } from "framer-motion";
 import { useNavigate, useLocation } from "react-router-dom";
import { MobileDrawer } from "./MobileDrawer";
import { BackLink } from "./navigation/BackLink";
import { useIsMobile } from "@/hooks/use-mobile";
import { mainNavItems } from "./mobile/MobileBottomNav";
import { cn } from "@/lib/utils";

interface MobileHeaderProps {
  title?: string;
  showTitle?: boolean;
  showNotifications?: boolean;
   forceShowBackButton?: boolean;
  /** Destino do Voltar quando nao ha historico interno (backPath/backFallback da pagina). */
  backFallback?: string;
  /** Voltar da propria tela (ex.: fechar modulo aberto por ?modulo=). */
  onBack?: () => void;
  /** Texto pequeno acima do titulo (trilha da tela no manifesto). */
  context?: string;
  className?: string;
}

export function MobileHeader({ 
  title, 
  showTitle = true, 
  showNotifications = true,
   forceShowBackButton = false,
  backFallback,
  onBack,
  context,
  className 
}: MobileHeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isMobile = useIsMobile();
  const navigate = useNavigate();
   const location = useLocation();

   // Show back button if forced or if we're not on a root/tab page
   // (as abas vem do mesmo manifesto do menu inferior, sem lista paralela).
   const shouldShowBack = forceShowBackButton || !mainNavItems.some((item) => item.path === location.pathname);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  if (!isMobile) return null;

  return (
    <>
      <header data-fixo className={cn(
        // fixed: o cabecalho de pagina do PageShell nao e mais sticky no celular, entao a barra precisa cobrir a rolagem.
          "fixed inset-x-0 top-0 z-40 w-full",
        "bg-background/80 backdrop-blur-xl",
        "border-b border-border/30",
        "shadow-sm",
        className
      )}>
        <div className="flex h-14 items-center justify-between px-4">
           {shouldShowBack ? (
             <BackLink to={backFallback} compacto onBack={onBack} className="h-11 w-11 justify-center px-0" />
           ) : (
             <motion.button
               whileTap={{ scale: 0.9 }}
               onClick={openDrawer}
               className="flex items-center justify-center w-10 h-10 rounded-xl bg-muted/60 hover:bg-muted active:bg-muted/80 transition-colors"
               aria-label="Abrir menu"
             >
               <Menu className="h-5 w-5" />
             </motion.button>
           )}

          {showTitle && (
            <motion.div 
              className="flex min-w-0 flex-1 flex-col items-center px-2"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {/* Celular: esta barra e o unico titulo visivel da tela (o h1 do
                  PageShell fica em sr-only no mobile). */}
              {context && (
                <span className="max-w-full truncate text-caption leading-tight text-muted-foreground">
                  {context}
                </span>
              )}
              <h1
                className="max-w-full truncate text-sm font-semibold leading-tight"
                title={title || "Task Gifts"}
              >
                {title || "Task Gifts"}
              </h1>
            </motion.div>
          )}

          {showNotifications ? (
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => navigate("/profile")}
              className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-muted/60 hover:bg-muted active:bg-muted/80 transition-colors"
              aria-label="Notificações"
            >
              <Bell className="h-5 w-5" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-primary rounded-full" />
            </motion.button>
          ) : (
            <div className="w-10" />
          )}
        </div>
      </header>

      <MobileDrawer open={drawerOpen} onClose={closeDrawer} />
    </>
  );
}
