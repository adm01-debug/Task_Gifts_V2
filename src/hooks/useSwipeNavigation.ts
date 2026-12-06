import { useEffect, useRef, useState } from "react";

import { useSmartBack } from "./useNavigationHelpers";
import { useHapticFeedback } from "./useHaptics";
import { consumiuGestoDeVoltar } from "./useOverlayHistory";
import {
  aoMudarPreferenciaDeApoio,
  lerPreferenciaDeApoio,
} from "@/lib/gestosDoApp";

/**
 * Overlay aberto, modal ou nao: o sheet do "Mais" (vaul) nao declara
 * aria-modal, o visualizador de modulo tambem nao, e o gesto pertence a eles.
 */
const SELETOR_OVERLAY =
  '[role="dialog"], [role="alertdialog"], [data-vaul-drawer], [data-state="open"][aria-modal="true"]';

/**
 * Elementos que consomem o gesto horizontal: carrossel de flashcards, slider,
 * tabela com rolagem lateral, etc. Marque com data-no-swipe-back o container
 * mais externo que deve bloquear o gesto.
 */
function gestoBloqueado(alvo: EventTarget | null): boolean {
  if (typeof document === "undefined") return false;
  // Overlay aberto (Dialog, Sheet, Drawer, visualizador de modulo): o gesto
  // pertence ao overlay, nao a trilha de navegacao atras dele.
  if (document.querySelector(SELETOR_OVERLAY)) {
    return true;
  }
  if (!(alvo instanceof Element)) return false;
  if (alvo.closest("[data-no-swipe-back], input, textarea, select, [role='slider']")) {
    return true;
  }
  // Ancestral que rola na horizontal (carrossel, tabela de ranking, kanban):
  // ali o arrasto para a direita e rolagem, nao "voltar".
  for (let no: Element | null = alvo; no && no !== document.body; no = no.parentElement) {
    if (no.scrollWidth > no.clientWidth + 2) {
      const overflowX = getComputedStyle(no).overflowX;
      if (overflowX === "auto" || overflowX === "scroll") return true;
    }
  }
  return false;
}

/** O gesto e o dono da tela? Raiz, login e telas de conta nao tem para onde voltar. */
function rotaSemGesto(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/auth" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/verificar" ||
    pathname.startsWith("/verificar/")
  );
}

/**
 * Velocidade minima (px/ms). Um arrasto lento e vertical de 3 s nao conta, mas
 * um deslize rapido sim; 0,08 px/ms (~5 px por frame) separa os dois.
 */
const VELOCIDADE_MINIMA = 0.08;

/**
 * useSwipeNavigation - Adds edge swipe gesture support for back navigation
 *
 * Ignora o gesto quando ha overlay aberto, quando ele nasce dentro de um
 * elemento marcado com data-no-swipe-back (ou de um campo/slider) ou de uma
 * area que rola na horizontal; exige deslocamento maior, angulo claramente
 * horizontal e velocidade minima, com margem de 2x entre eixo X e Y.
 *
 * Nao navega quando nao ha historico interno: no celular, o gesto de borda do
 * sistema (iOS, Android 13+) continua sendo o dono do caso em que a tela e a
 * primeira da sessao — o nosso so cobre o Voltar dentro do app.
 *
 * Pode ser desligado em Acessibilidade > "Deslizar para voltar" (gesto de
 * ponteiro nao e a unica via: o botao Voltar segue em todas as telas).
 */
export function useSwipeNavigation(threshold = 80, edgeSize = 15) {
  const { voltarPorGesto, canGoBack } = useSmartBack();
  const haptic = useHapticFeedback();
  const [ligado, setLigado] = useState(() => lerPreferenciaDeApoio("gestosDeVoltar"));
  const touchStart = useRef<{ x: number; y: number; t: number; alvo: EventTarget | null } | null>(
    null,
  );

  useEffect(() => {
    setLigado(lerPreferenciaDeApoio("gestosDeVoltar"));
    return aoMudarPreferenciaDeApoio("gestosDeVoltar", setLigado);
  }, []);

  useEffect(() => {
    if (!ligado) {
      touchStart.current = null;
      return;
    }

    const handleTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      if (e.touches.length > 1) {
        // Pinca/zoom comeca na borda as vezes: nao e gesto de voltar.
        touchStart.current = null;
        return;
      }
      // Only trigger if starting near the left edge
      if (touch.clientX < edgeSize) {
        touchStart.current = { x: touch.clientX, y: touch.clientY, t: Date.now(), alvo: e.target };
      } else {
        touchStart.current = null;
      }
    };

    // touchcancel: o sistema tomou o toque (ligacao, gesto do SO, scroll).
    // Sem isso o inicio fica velho e o proximo touchend compara com ele.
    const cancelar = () => {
      touchStart.current = null;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!touchStart.current) return;

      const inicio = touchStart.current;
      touchStart.current = null;

      const touch = e.changedTouches[0];
      if (!touch) return;
      const deltaX = touch.clientX - inicio.x;
      const deltaY = Math.abs(touch.clientY - inicio.y);
      const duracao = Math.max(Date.now() - inicio.t, 1);

      // Horizontal swipe to the right, com angulo claramente horizontal
      if (deltaX <= threshold) return;
      if (deltaY * 2 >= deltaX) return;
      if (deltaX / duracao < VELOCIDADE_MINIMA) return;
      // O Voltar ja fechou um overlay neste gesto (ex.: gaveta "Mais"): nao
      // pode tambem sair da pagina.
      if (consumiuGestoDeVoltar()) return;
      if (gestoBloqueado(inicio.alvo) || gestoBloqueado(e.target)) return;
      if (rotaSemGesto(window.location.pathname)) return;

      // Raiz (Dashboard) ou primeira tela da sessao: o gesto nativo do iOS e
      // do Android tambem nao faz nada ali, e o nosso iria para o fallback.
      if (!canGoBack) return;

      haptic.trigger("medium");
      voltarPorGesto();
    };

    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });
    window.addEventListener("touchcancel", cancelar, { passive: true });

    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("touchcancel", cancelar);
    };
  // 1) Swipe pela borda esquerda duplica o gesto nativo do iOS/Android 13+, que
  // ja volta uma tela. Com a metade da janela fora da borda, o gesto do app
  // continua funcionando (e o botao Voltar segue em todas as telas) sem
  // competir com o do sistema na mesma faixa.
  // 2) `navigate` saiu da dependencia: a navegacao acontece em voltarPorGesto.
  }, [threshold, edgeSize, haptic, voltarPorGesto, canGoBack, ligado]);
}
