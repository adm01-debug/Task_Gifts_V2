import { renderHook } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

/**
 * Etapa 36: sem historico interno (Dashboard, primeira tela da sessao) o gesto
 * de borda nao navega — no celular esse caso e do gesto nativo do sistema.
 */
const estado = vi.hoisted(() => ({ goBack: vi.fn(), canGoBack: true }));

vi.mock("@/hooks/useNavigationHelpers", () => ({
  useSmartBack: () => ({ goBack: estado.goBack, voltarPorGesto: estado.goBack, canGoBack: estado.canGoBack }),
}));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ trigger: vi.fn() }),
}));

import { useSwipeNavigation } from "@/hooks/useSwipeNavigation";

function envolver({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>;
}

function deslizar(alvo: Element, de = 10, ate = 150) {
  alvo.dispatchEvent(new TouchEvent("touchstart", {
    bubbles: true,
    touches: [{ clientX: de, clientY: 300 } as unknown as Touch],
  }));
  alvo.dispatchEvent(new TouchEvent("touchend", {
    bubbles: true,
    changedTouches: [{ clientX: ate, clientY: 300 } as unknown as Touch],
  }));
}

beforeEach(() => {
  // O gesto tem rota: raiz, login e senha ficam de fora (etapa 138).
  window.history.replaceState(null, "", "/feed");
  estado.goBack.mockReset();
  estado.canGoBack = true;
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("gesto de borda sem historico", () => {
  it("nao chama Voltar quando a tela e a primeira da sessao", () => {
    estado.canGoBack = false;
    renderHook(() => useSwipeNavigation(), { wrapper: envolver });

    deslizar(document.body);

    expect(estado.goBack).not.toHaveBeenCalled();
  });

  it("continua voltando quando ha historico interno", () => {
    renderHook(() => useSwipeNavigation(), { wrapper: envolver });

    deslizar(document.body);

    expect(estado.goBack).toHaveBeenCalledTimes(1);
  });
});
