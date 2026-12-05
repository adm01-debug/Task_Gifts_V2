import { useEffect, useState, memo } from "react";
import { useLocation } from "react-router-dom";
import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useRotaSuspensa } from "./SinalDeCarregamento";

const ESPERA_MS = 100;

/**
 * TopLoadingBar - barra fina no topo, agora guiada por carregamento de verdade.
 *
 * Antes: nascia a cada navegacao, enchia por setInterval e "terminava" sempre
 * por um timer de 300 ms — sumia com a tela ainda vazia (etapa 60). Agora ela
 * so segue trabalho pendente: chunk da rota (Suspense) e queries ainda sem
 * dados / mutations. Refetch de fundo nao acende a barra.
 *
 * Instancia unica, montada em App: o PageShell tambem montava uma, entao
 * qualquer rota com PageShell tinha duas barras sobrepostas.
 */
export const TopLoadingBar = memo(() => {
  const location = useLocation();
  const semMovimento = useReducedMotion() ?? false;
  const rotaSuspensa = useRotaSuspensa();
  const buscas = useIsFetching({ predicate: (consulta) => consulta.state.data === undefined });
  const gravacoes = useIsMutating();
  const pendente = rotaSuspensa || buscas > 0 || gravacoes > 0;

  const [visivel, setVisivel] = useState(false);
  const [progresso, setProgresso] = useState(0);

  // Espera 100 ms antes de aparecer: carregamento instantaneo nao pisca.
  useEffect(() => {
    if (!pendente) return;
    const timer = window.setTimeout(() => setVisivel(true), ESPERA_MS);
    return () => window.clearTimeout(timer);
  }, [pendente]);

  // Cresce so enquanto ha trabalho: 90% e teto ate terminar de verdade.
  useEffect(() => {
    if (!pendente) return;
    const timer = window.setInterval(() => {
      setProgresso((atual) => (atual >= 90 ? atual : atual + (atual < 50 ? 8 : 2)));
    }, 200);
    return () => window.clearInterval(timer);
  }, [pendente]);

  // Completa e some no mesmo quadro em que o trabalho acaba.
  useEffect(() => {
    if (pendente) return;
    setProgresso((atual) => (atual > 0 ? 100 : 0));
    const timer = window.setTimeout(() => {
      setVisivel(false);
      setProgresso(0);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [pendente, location.key]);

  return (
    <AnimatePresence>
      {visivel && (
        <motion.div
          key="barra-de-progresso"
          // Decorativa: quem anuncia o carregamento e a troca de tela e o
          // #route-announcer (PageTransition); a barra piscaria a cada rota.
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-0.5 bg-primary z-[9999] origin-left"
          style={semMovimento ? undefined : { transform: `scaleX(${Math.max(progresso, 8) / 100})` }}
          initial={{ scaleX: semMovimento ? 1 : 0 }}
          animate={semMovimento ? {} : { scaleX: Math.max(progresso, 8) / 100 }}
          exit={{ opacity: 0 }}
          transition={{ duration: semMovimento ? 0 : 0.2, ease: "easeOut" }}
        />
      )}
    </AnimatePresence>
  );
});

TopLoadingBar.displayName = "TopLoadingBar";
