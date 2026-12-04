import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ScrollToTopFAB } from "@/components/mobile";

/**
 * Botao "voltar ao topo" ligado a area que realmente rola na rota atual.
 *
 * A maior parte das telas rola na janela; o Dashboard (desktop) rola dentro do
 * div marcado com `[data-scroll-container]`. O elemento so existe depois que a
 * rota monta, por isso a busca acontece a cada troca de rota — um frame depois,
 * para os filhos da rota ja estarem no DOM.
 */
export function ScrollToTopFABDaRota() {
  const location = useLocation();
  const [container, setContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setContainer(document.querySelector<HTMLElement>("[data-scroll-container]"));
    });
    return () => cancelAnimationFrame(frame);
  }, [location.key]);

  return <ScrollToTopFAB container={container} />;
}
