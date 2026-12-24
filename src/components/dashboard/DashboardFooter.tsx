import { memo, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, Cpu, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * CommandStatusBar - High-end status bar for the dashboard
 * Replaces the simple footer with a tactical command center feel
 */
export const DashboardFooter = memo(function DashboardFooter() {
  const [time, setTime] = useState(new Date());
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const marcarOnline = () => setOnline(true);
    const marcarOffline = () => setOnline(false);
    window.addEventListener("online", marcarOnline);
    window.addEventListener("offline", marcarOffline);
    return () => {
      window.removeEventListener("online", marcarOnline);
      window.removeEventListener("offline", marcarOffline);
    };
  }, []);

  const formattedTime = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const versao = import.meta.env.VITE_APP_VERSION || "dev";

  return (
    <footer 
      className="sticky bottom-0 z-30 w-full px-4 md:px-8 py-2.5 bg-background/40 backdrop-blur-xl border-t border-border/50 hidden md:block"
      role="contentinfo"
    >
      <div className="flex items-center justify-between gap-6 max-w-[1800px] mx-auto">
        {/* Estado real da sessao: conexao do navegador, nao metrica inventada */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <Activity className={cn("w-3.5 h-3.5", online ? "text-success animate-pulse" : "text-destructive")} />
            <span className="text-caption font-semibold uppercase tracking-widest text-muted-foreground">
              {online ? "Conectado" : "Sem conexao"}
            </span>
          </div>
        </div>

        {/* Center Tagline */}
        <motion.p 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-caption font-bold text-muted-foreground tracking-[0.3em] uppercase hidden lg:block"
        >
          Operando em <span className="text-primary">Modo elite</span> • Rumo ao 10/10
        </motion.p>

        {/* Tactical Info */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 group cursor-help">
            <Cpu className="w-3.5 h-3.5 text-accent transition-transform group-hover:rotate-45" />
            <span className="text-caption font-semibold uppercase tracking-widest text-muted-foreground">Versao {versao}</span>
          </div>
          <div className="flex items-center gap-3 px-3 py-1 bg-primary/5 rounded-lg border border-primary/20">
            <Clock className="w-3.5 h-3.5 text-primary" />
            <span className="text-caption font-semibold tracking-tighter text-primary font-mono tabular-nums">
              {formattedTime}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
});
