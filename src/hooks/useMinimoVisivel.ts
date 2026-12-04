import { useEffect, useRef, useState } from "react";
import { MINIMO_VISIVEL_PADRAO_MS } from "@/components/navigation/IndicadorAtrasado";

/**
 * Segura um indicador por `minVisivel` ms mesmo quando o conteudo chega antes
 * (etapa 70): evita o pisca-pisca de um quadro que apareceu e sumiu em 80 ms.
 * Devolve `true` enquanto o indicador precisa continuar na tela.
 */
export function useMinimoVisivel(visivel: boolean, minVisivel = MINIMO_VISIVEL_PADRAO_MS) {
  const [segurando, setSegurando] = useState(visivel);
  const entrouEm = useRef<number | null>(null);

  useEffect(() => {
    if (visivel) {
      entrouEm.current = Date.now();
      setSegurando(true);
      return;
    }
    if (entrouEm.current === null) return;
    const restante = minVisivel - (Date.now() - entrouEm.current);
    if (restante <= 0) {
      setSegurando(false);
      return;
    }
    const t = setTimeout(() => setSegurando(false), restante);
    return () => clearTimeout(t);
  }, [visivel, minVisivel]);

  return segurando;
}
