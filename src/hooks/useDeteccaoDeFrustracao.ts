import { useCallback, useEffect, useRef } from "react";
import { track } from "@/lib/trackEventos";

/**
 * Anexo A15: frustracao no toque.
 *
 * Dois sinais de que o usuario esta preso na navegacao, medidos no proprio
 * elemento (sem script de terceiro):
 *
 * - rage-click: tres cliques no mesmo ponto em ate um segundo;
 * - toque morto: clicar num item de navegacao cujo destino e a tela em que ele
 *   ja esta e, 400 ms depois, a rota continua a mesma.
 *
 * So telemetria: nada muda de comportamento. Quem chama passa a rota atual
 * para a comparacao do toque morto.
 */

export const CLIQUES_PARA_FRUSTACAO = 3;
export const JANELA_DE_CLIQUES_MS = 1000;
export const RAIO_DO_MESMO_ALVO_PX = 30;
export const ESPERA_DO_TOQUE_MORTO_MS = 400;
/** Um alvo nao vira evento de novo antes disto (evita rajada de eventos). */
const ESPERA_ENTRE_EVENTOS_MS = 2000;

interface Clique {
  t: number;
  x: number;
  y: number;
}

export function useDeteccaoDeFrustracao(destinoAtual: string) {
  const cliques = useRef<Clique[]>([]);
  const ultimoEvento = useRef(0);
  const destino = useRef(destinoAtual);

  useEffect(() => {
    destino.current = destinoAtual;
  }, [destinoAtual]);

  const pertoDoUltimo = (clique: Clique) => {
    const ultimo = cliques.current[cliques.current.length - 1];
    if (!ultimo) return true;
    return Math.hypot(clique.x - ultimo.x, clique.y - ultimo.y) <= RAIO_DO_MESMO_ALVO_PX;
  };

  const aoClicar = useCallback((evento: React.MouseEvent<HTMLElement>) => {
    const agora = Date.now();
    if (agora - ultimoEvento.current < ESPERA_ENTRE_EVENTOS_MS) return;

    const clique: Clique = { t: agora, x: evento.clientX, y: evento.clientY };
    cliques.current = cliques.current.filter((c) => agora - c.t <= JANELA_DE_CLIQUES_MS);

    if (!pertoDoUltimo(clique)) {
      cliques.current = [clique];
      return;
    }
    cliques.current.push(clique);

    if (cliques.current.length >= CLIQUES_PARA_FRUSTACAO) {
      cliques.current = [];
      ultimoEvento.current = agora;
      track("nav_rage_click", { clicks: CLIQUES_PARA_FRUSTACAO, route: destino.current });
      return;
    }

    const link = (evento.target as Element | null)?.closest?.("a[href]");
    if (!link) return;
    const caminho = link.getAttribute("href") ?? "";
    if (!caminho || caminho.split(/[?#]/)[0] !== destino.current) return;

    // Clicou onde ja esta: se a rota nao mudar, o toque nao fez nada visivel.
    // So a partir do primeiro clique da janela, para nao disparar varias vezes
    // enquanto o rage-click ainda esta sendo contado.
    if (cliques.current.length > 1) return;
    setTimeout(() => {
      if (destino.current === caminho) track("nav_toque_morto", { route: caminho });
    }, ESPERA_DO_TOQUE_MORTO_MS);
  }, []);

  useEffect(() => () => {
    cliques.current = [];
  }, []);

  return { aoClicar };
}
