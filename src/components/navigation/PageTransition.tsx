import { motion, HTMLMotionProps, useReducedMotion } from "framer-motion";
import { ReactNode, forwardRef, useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Módulo (não o ref): o efeito roda uma vez por montagem, não a cada re-render
// que recria o conteúdo, e cada transição nova zera o relógio.
let ultimaTrocaDeRota = 0;

/**
 * Em SPA o foco continua no link do menu depois de navegar, e o leitor de tela
 * não o avisa que a página mudou. Move o foco para o landmark principal (sem
 * roubá-lo de quem já está digitando) e anuncia a nova rota numa região viva.
 */
function aoTrocarDeRota(pathname: string) {
  const agora = Date.now();
  if (agora - ultimaTrocaDeRota < 500) return;
  ultimaTrocaDeRota = agora;

  const principal = document.getElementById("main-content");
  if (!principal) return;

  const ativo = document.activeElement as HTMLElement | null;
  const digitando = !!ativo && (ativo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(ativo.tagName));
  if (!ativo || ativo === document.body || digitando) {
    principal.focus({ preventScroll: true });
  }

  // Só anuncia se o título já foi atualizado; senão lê o texto do heading da rota.
  const rotulo =
    document.title.trim() ||
    principal.querySelector("h1")?.textContent?.trim() ||
    pathname;

  const regiao = document.getElementById("route-announcer");
  if (!regiao) return;
  regiao.textContent = "";
  window.setTimeout(() => {
    regiao.textContent = `Página: ${rotulo}`;
  }, 50);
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
