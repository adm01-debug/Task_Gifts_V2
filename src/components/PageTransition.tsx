import { motion, HTMLMotionProps } from "framer-motion";
import { ReactNode, forwardRef, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

// Módulo (não ref): o efeito roda uma vez por montagem, não a cada re-render que
// recria o conteúdo, e cada transição nova zera o relógio.
let ultimaTrocaDeRota = 0;

/**
 * Em SPA o foco continua no link do menu depois de navegar e o leitor de tela
 * não avisa que a página mudou. Move o foco para o landmark principal (sem
 * roubá-lo de quem já está digitando) e anuncia a nova rota numa região viva.
 */
function aoTrocarDeRota(pathname: string) {
  const agora = Date.now();
  if (agora - ultimaTrocaDeRota < 500) return;
  ultimaTrocaDeRota = agora;

  const principal = document.getElementById("main-content");
  if (!principal) return;

  const ativo = document.activeElement as HTMLElement | null;
  const digitando =
    !!ativo && (ativo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(ativo.tagName));
  if (!ativo || ativo === document.body || digitando) {
    principal.focus({ preventScroll: true });
  }

  // O título da rota é gravado num efeito de SEOHead, portanto pode estar
  // desatualizado aqui: o h1 da própria página é a segunda tentativa.
  const rotulo =
    principal.querySelector("h1")?.textContent?.trim() || document.title.trim() || pathname;

  const região = document.getElementById("route-announcer");
  if (!região) return;
  região.textContent = "";
  window.setTimeout(() => {
    região.textContent = `Página: ${rotulo}`;
  }, 50);
}

interface PageTransitionProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
}

/**
 * PageTransition - Fornece uma animacao de transição suave entre páginas
 * Pode ser estendido para suportar diferentes tipos de animacoes (slide, fade, scale)
 */
export const PageTransition = forwardRef<HTMLDivElement, PageTransitionProps>(
  ({ children, className, ...props }, ref) => {
    const location = useLocation();
    const primeiraRota = useRef(true);

    useEffect(() => {
      if (primeiraRota.current) {
        primeiraRota.current = false;
        return;
      }
      aoTrocarDeRota(location.pathname);
    }, [location.pathname]);

    return (
      <>
        <motion.div
          key={location.pathname}
          ref={ref}
          // Sem blur: animar `filter` forca repaint da página inteira a cada
          // troca de rota, e o blur(0px) do estado final mantem uma camada de
          // filtro viva de graca. Opacidade e deslocamento bastam.
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{
            duration: 0.25,
            ease: [0.23, 1, 0.32, 1],
          }}
          className={className}
          {...props}
        >
          {children}
        </motion.div>
        <div
          id="route-announcer"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        />
      </>
    );
  }
);

PageTransition.displayName = "PageTransition";
