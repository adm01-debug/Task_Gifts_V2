import { renderHook } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { useSwipeNavigation } from "@/hooks/useSwipeNavigation";

/**
 * Etapa 10: o gesto de voltar pela borda esquerda nao pode disparar quando ha
 * um overlay aberto (dialogo de resgate, visualizador de modulo) nem quando o
 * toque nasce dentro de um elemento que rola na horizontal (carrossel, tabela).
 */

const goBack = vi.fn();
vi.mock("@/hooks/useNavigationHelpers", () => ({
  useSmartBack: () => ({ goBack, voltarPorGesto: goBack, canGoBack: true }),
}));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ trigger: vi.fn() }),
}));

function envolver({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>;
}

function deslizar(alvo: Element, de = 10, ate = 150, dy = 0) {
  alvo.dispatchEvent(new TouchEvent("touchstart", {
    bubbles: true,
    touches: [{ clientX: de, clientY: 300 } as unknown as Touch],
  }));
  alvo.dispatchEvent(new TouchEvent("touchend", {
    bubbles: true,
    changedTouches: [{ clientX: ate, clientY: 300 + dy } as unknown as Touch],
  }));
}

beforeEach(() => {
  // O gesto tem rota: raiz, login e senha ficam de fora (etapa 138).
  window.history.replaceState(null, "", "/feed");
  goBack.mockReset();
  document.body.innerHTML = "";
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("gesto de voltar", () => {
  it("volta quando o deslize comeca na borda e nao ha overlay", () => {
    renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    deslizar(document.body);
    expect(goBack).toHaveBeenCalledTimes(1);
  });

  it("ignora o gesto com um dialogo modal aberto", () => {
    const dialogo = document.createElement("div");
    dialogo.setAttribute("role", "dialog");
    dialogo.setAttribute("aria-modal", "true");
    document.body.appendChild(dialogo);

    renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    deslizar(dialogo);

    expect(goBack).not.toHaveBeenCalled();
  });

  it("ignora o gesto dentro de area marcada para rolagem horizontal", () => {
    const carrossel = document.createElement("div");
    carrossel.setAttribute("data-no-swipe-back", "");
    const cartao = document.createElement("div");
    carrossel.appendChild(cartao);
    document.body.appendChild(carrossel);

    renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    deslizar(cartao);

    expect(goBack).not.toHaveBeenCalled();
  });

  it("ignora deslize curto ou diagonal", () => {
    renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    deslizar(document.body, 10, 60);
    deslizar(document.body, 10, 150, 120);

    expect(goBack).not.toHaveBeenCalled();
  });

  it("ignora toque que nao comeca na borda", () => {
    renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    deslizar(document.body, 200, 340);

    expect(goBack).not.toHaveBeenCalled();
  });
});
