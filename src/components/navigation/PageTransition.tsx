import { motion, HTMLMotionProps, useReducedMotion } from "framer-motion";
import { ReactNode, forwardRef, useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

import { anunciarRota } from "@/lib/anuncioDeRota";

// Módulo (não o ref): o efeito roda uma vez por montagem, não a cada re-render
// que recria o conteúdo, e cada transição nova zera o relógio.
let ultimaTrocaDeRota = 0;

// A primeira rota aberta já vem com o foco onde o navegador deixou; só as
// trocas seguintes levam o foco para o conteúdo.
let jaNavegou = false;

/**
 * Em SPA o foco continua no link do menu depois de navegar, e o leitor de tela
 * não o avisa que a página mudou. Move o foco para o landmark principal (sem
 * roubá-lo de quem já está digitando) e anuncia a nova rota numa região viva.
 */
function aoTrocarDeRota(pathname: string) {
  if (!jaNavegou) {
    jaNavegou = true;
    return;
  }
  const agora = Date.now();
  if (agora - ultimaTrocaDeRota < 500) return;
  ultimaTrocaDeRota = agora;

  // O `#main-content` do esqueleto de carga (etapa 59) tem `data-esqueleto`:
  // focar nele perderia o foco quando o chunk chegasse e ele fosse trocado pelo
  // conteúdo real, então esperamos o miolo de verdade aparecer.
  const inicio = Date.now();
  const focarQuandoHouverConteudo = () => {
    const principal = document.getElementById("main-content");
    if (principal && principal.dataset.esqueleto !== "true") {
      const ativo = document.activeElement as HTMLElement | null;
      const digitando = !!ativo && (ativo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(ativo.tagName));
      // Dentro de um dialog aberto o foco pertence ao dialog, não à página.
      const emDialogo = !!ativo?.closest('[role="dialog"], [role="alertdialog"]');
      if (!emDialogo && (!ativo || ativo === document.body || digitando)) {
        principal.focus({ preventScroll: true });
      }
      return;
    }
    if (Date.now() - inicio > 1500) return;
    requestAnimationFrame(focarQuandoHouverConteudo);
  };
  focarQuandoHouverConteudo();

  anunciarRota(pathname);
}

interface PageTransitionProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
}

/**
 * PageTransition - Fornece uma animação de transição suave entre páginas
 * Pode ser estendido para suportar diferentes tipos de animações (slide, fade, scale)
 */
export const PageTransition = forwardRef<HTMLDivElement, PageTransitionProps>(
  ({ children, className, ...props }, ref) => {
    const location = useLocation();
    const primeiraRota = useRef(true);
    const semMovimento = useReducedMotion();
    // POP = Voltar/Avançar: entra pela esquerda, bem curtinho (o conteúdo já
    // está em cache e a resposta de "Voltar" precisa parecer instantânea).
    // PUSH = página nova: entra pela direita. A direção diz de onde veio.
    const voltando = useNavigationType() === "POP";
    const deslocamento = voltando ? -12 : 12;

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
          // Sem blur: animar `filter` força repaint da página inteira a cada
          // troca de rota, e o blur(0px) do estado final mantém uma camada de
          // filtro viva de graça. Opacidade e deslocamento bastam.
          // Só entrada: sem fase de saída a rota nova aparece imediatamente
          // (o AnimatePresence com mode="wait" custava mais 250 ms por clique).
          // Movimento reduzido = so um fade curto (sem `x`, logo sem transform).
          initial={semMovimento ? { opacity: 0 } : { opacity: 0, x: deslocamento }}
          animate={semMovimento ? { opacity: 1 } : { opacity: 1, x: 0 }}
          transition={
            semMovimento
              ? { duration: 0.1, ease: "linear" }
              : { duration: voltando ? 0.1 : 0.15, ease: [0.23, 1, 0.32, 1] }
          }
          className={className}
          {...props}
        >
          {children}
        </motion.div>
        <div id="route-announcer" role="status" aria-live="polite" aria-atomic="true" className="sr-only" />
      </>
    );
  }
);
