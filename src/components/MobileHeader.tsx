import { useState, useCallback } from "react";
 import { Menu, Bell, Search } from "lucide-react";
import { motion } from "framer-motion";
 import { useNavigate, useLocation } from "react-router-dom";
import { MobileDrawer } from "./MobileDrawer";
import { GlobalSearch } from "./GlobalSearch";
import {
  BolinhaDeNaoLidas,
  ContagemDeNaoLidas,
  NotificationCenter,
} from "./NotificationCenter";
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
  const _navigate = useNavigate();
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
        "safe-area-top",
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

          <div className="flex items-center gap-1">
            {/* Etapa 172: a busca estava dois toques adiante (menu > Buscar) e
                so' existia no drawer. A lupa abre o mesmo CommandDialog direto
                da barra superior, em qualquer tela, com 44px de alvo. */}
            <GlobalSearch
              trigger={
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  aria-label="Abrir busca"
                  className="flex items-center justify-center size-11 rounded-xl bg-muted/60 hover:bg-muted active:bg-muted/80 transition-colors"
                >
                  <Search className="h-5 w-5" />
                </motion.button>
              }
            />
            {showNotifications ? (
              // Etapa 147: o sino do celular abre as notificacoes reais, como no
              // desktop (antes navegava para /profile com uma bolinha eterna).
              <ContagemDeNaoLidas>
                <NotificationCenter
                  trigger={
                    <motion.button
                      whileTap={{ scale: 0.9 }}
                      className="relative flex items-center justify-center size-11 rounded-xl bg-muted/60 hover:bg-muted active:bg-muted/80 transition-colors"
                    >
                      <Bell className="h-5 w-5" />
                      <BolinhaDeNaoLidas />
                    </motion.button>
                  }
                />
              </ContagemDeNaoLidas>
            ) : null}
          </div>
        </div>
      </header>
      {/* A barra e fixed: este espacador devolve a altura dela (mais o safe-area)
          para o topo da pagina nao ficar coberto. Em tela baixa o header vira
          static (index.css) e o espacador sobraria. */}
      <div
        aria-hidden="true"
        data-espacador-do-cabecalho
        className="h-[calc(3.5rem+env(safe-area-inset-top))] [@media(max-height:500px)]:hidden"
      />

      <MobileDrawer open={drawerOpen} onClose={closeDrawer} />
    </>
  );
}
