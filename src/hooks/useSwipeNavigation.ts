import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

import { useSmartBack } from "./useNavigationHelpers";
import { useHapticFeedback } from "./useHaptics";
import { consumiuGestoDeVoltar } from "./useOverlayHistory";

const SELETOR_OVERLAY = '[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]';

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
  if (alvo instanceof Element && alvo.closest("[data-no-swipe-back]")) return true;
  return false;
}

/**
 * useSwipeNavigation - Adds edge swipe gesture support for back navigation
 *
 * Ignora o gesto quando ha overlay aberto ou quando ele nasce dentro de um
 * elemento marcado com data-no-swipe-back; exige deslocamento maior e angulo
 * claramente horizontal para nao competir com a rolagem vertical.
 *
 * Nao navega quando nao ha historico interno: no celular, o gesto de borda do
 * sistema (iOS, Android 13+) continua sendo o dono do caso em que a tela e a
 * primeira da sessao — o nosso so cobre o Voltar dentro do app.
 */
export function useSwipeNavigation(threshold = 80, edgeSize = 30) {
  const { goBack, canGoBack } = useSmartBack();
  const haptic = useHapticFeedback();
  const navigate = useNavigate();
  const touchStart = useRef<{ x: number; y: number; alvo: EventTarget | null } | null>(null);

  useEffect(() => {
    const handleTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      // Only trigger if starting near the left edge
      if (touch.clientX < edgeSize) {
        touchStart.current = { x: touch.clientX, y: touch.clientY, alvo: e.target };
      } else {
        touchStart.current = null;
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!touchStart.current) return;

      const inicio = touchStart.current;
      touchStart.current = null;

      const touch = e.changedTouches[0];
      if (!touch) return;
      const deltaX = touch.clientX - inicio.x;
      const deltaY = Math.abs(touch.clientY - inicio.y);

      // Horizontal swipe to the right, com angulo claramente horizontal
      if (deltaX <= threshold) return;
      if (deltaY >= Math.abs(deltaX) / 2) return;
      // O Voltar ja fechou um overlay neste gesto (ex.: gaveta "Mais"): nao
      // pode tambem sair da pagina.
      if (consumiuGestoDeVoltar()) return;
      if (gestoBloqueado(inicio.alvo) || gestoBloqueado(e.target)) return;

      // Raiz (Dashboard) ou primeira tela da sessao: o gesto nativo do iOS e
      // do Android tambem nao faz nada ali, e o nosso iria para o fallback.
      if (!canGoBack) return;

      haptic.trigger("medium");
      goBack();
    };

    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [navigate, threshold, edgeSize, haptic, goBack, canGoBack]);
}
