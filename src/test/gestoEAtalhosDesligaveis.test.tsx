import { act, fireEvent, renderHook } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { useSwipeNavigation } from "@/hooks/useSwipeNavigation";
import { JANELA_DO_G_MS, useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { salvarPreferenciaDeApoio } from "@/lib/gestosDoApp";

/**
 * Etapa 138/139: o gesto de voltar e os atalhos de tecla unica precisam
 * respeitar contexto (dialogo, campo, rolagem horizontal, modificadores) e
 * poder ser desligados pelo painel de Acessibilidade (WCAG 2.5.1 e 2.1.4).
 */

const goBack = vi.fn();
const navigate = vi.fn();
vi.mock("@/hooks/useNavigationHelpers", () => ({
  useSmartBack: () => ({ goBack, voltarPorGesto: goBack, canGoBack: true }),
}));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ trigger: vi.fn() }),
}));
vi.mock("react-router-dom", async (original) => {
  const real = await original<typeof import("react-router-dom")>();
  return { ...real, useNavigate: () => navigate };
});

function envolver({ children }: { children: ReactNode }) {
  return <MemoryRouter initialEntries={["/feed"]}>{children}</MemoryRouter>;
}

function deslizar(alvo: Element, de = 10, ate = 160, rota = "/feed") {
  window.history.replaceState(null, "", rota);
  alvo.dispatchEvent(new TouchEvent("touchstart", {
    bubbles: true,
    touches: [{ clientX: de, clientY: 300 } as unknown as Touch],
  }));
  alvo.dispatchEvent(new TouchEvent("touchend", {
    bubbles: true,
    changedTouches: [{ clientX: ate, clientY: 300 } as unknown as Touch],
  }));
}

function teclar(alvo: HTMLElement, init: KeyboardEventInit) {
  fireEvent.keyDown(alvo, init);
}

beforeEach(() => {
  goBack.mockReset();
  navigate.mockReset();
  localStorage.clear();
  document.body.innerHTML = "";
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("gesto de voltar (etapa 138)", () => {
  it("volta no deslize limpo a partir da borda", () => {
    renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    deslizar(document.body);
    expect(goBack).toHaveBeenCalledTimes(1);
  });

  it("não volta quando o toque nasce dentro de um campo", () => {
    const campo = document.createElement("input");
    document.body.appendChild(campo);
    renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    deslizar(campo);
    expect(goBack).not.toHaveBeenCalled();
  });

  it("não volta quando o toque nasce em área com rolagem horizontal", () => {
    const carrossel = document.createElement("div");
    carrossel.style.overflowX = "auto";
    Object.defineProperty(carrossel, "scrollWidth", { value: 900 });
    Object.defineProperty(carrossel, "clientWidth", { value: 300 });
    const cartao = document.createElement("span");
    carrossel.appendChild(cartao);
    document.body.appendChild(carrossel);

    renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    deslizar(cartao);
    expect(goBack).not.toHaveBeenCalled();
  });

  it("não volta dentro de diálogo não modal (sheet)", () => {
    const sheet = document.createElement("div");
    sheet.setAttribute("role", "dialog");
    document.body.appendChild(sheet);
    renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    deslizar(sheet);
    expect(goBack).not.toHaveBeenCalled();
  });

  it("touchcancel zera o início e o toque seguinte não conta como deslize", () => {
    renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    window.history.replaceState(null, "", "/feed");
    document.body.dispatchEvent(new TouchEvent("touchstart", {
      bubbles: true,
      touches: [{ clientX: 10, clientY: 300 } as unknown as Touch],
    }));
    window.dispatchEvent(new TouchEvent("touchcancel", { bubbles: true }));
    document.body.dispatchEvent(new TouchEvent("touchend", {
      bubbles: true,
      changedTouches: [{ clientX: 400, clientY: 300 } as unknown as Touch],
    }));
    expect(goBack).not.toHaveBeenCalled();
  });

  it("não volta na raiz nem na tela de login", () => {
    const ver = renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    for (const rota of ["/", "/auth", "/reset-password"]) {
      deslizar(document.body, 10, 160, rota);
    }
    expect(goBack).not.toHaveBeenCalled();
    ver.unmount();
  });

  it("com a preferência desligada nada acontece", () => {
    salvarPreferenciaDeApoio("gestosDeVoltar", false);
    renderHook(() => useSwipeNavigation(), { wrapper: envolver });
    deslizar(document.body);
    expect(goBack).not.toHaveBeenCalled();
  });
});

describe("atalhos de teclado (etapa 139)", () => {
  it("Ctrl+G não arma o modo de navegação", () => {
    const { result } = renderHook(() => useKeyboardShortcuts(), { wrapper: envolver });
    act(() => teclar(document.body, { key: "g", ctrlKey: true }));
    expect(result.current.gPressed).toBe(false);
  });

  it("G + letra navega dentro da janela ampliada e o indicador é anunciado", () => {
    const { result } = renderHook(() => useKeyboardShortcuts(), { wrapper: envolver });
    act(() => teclar(document.body, { key: "g" }));
    expect(result.current.gPressed).toBe(true);
    expect(JANELA_DO_G_MS).toBeGreaterThanOrEqual(4000);
    act(() => teclar(document.body, { key: "t" }));
    expect(navigate).toHaveBeenCalledWith("/trails");
  });

  it("G dentro de select/combobox ou de diálogo não arma o modo", () => {
    const { result } = renderHook(() => useKeyboardShortcuts(), { wrapper: envolver });
    const combo = document.createElement("div");
    combo.setAttribute("role", "combobox");
    document.body.appendChild(combo);
    const dialogo = document.createElement("div");
    dialogo.setAttribute("role", "dialog");
    const texto = document.createElement("p");
    dialogo.appendChild(texto);
    document.body.appendChild(dialogo);
    const select = document.createElement("select");
    document.body.appendChild(select);

    act(() => teclar(combo, { key: "g" }));
    expect(result.current.gPressed).toBe(false);
    act(() => teclar(texto, { key: "g" }));
    expect(result.current.gPressed).toBe(false);
    act(() => teclar(select, { key: "g" }));
    expect(result.current.gPressed).toBe(false);
  });

  it("G dentro de overlay sem role=dialog (sheet, menu, lista) não arma o modo", () => {
    const { result } = renderHook(() => useKeyboardShortcuts(), { wrapper: envolver });
    const overlays = document.createElement("div");
    overlays.innerHTML = `
      <div data-radix-popper-content-wrapper><button>item popover</button></div>
      <div role="menu"><button>item menu</button></div>
      <div role="listbox"><button>item lista</button></div>
    `;
    document.body.appendChild(overlays);

    for (const item of Array.from(overlays.querySelectorAll("button"))) {
      act(() => teclar(item as HTMLElement, { key: "g" }));
      expect(result.current.gPressed).toBe(false);
    }
  });

  it("com os atalhos desligados nem G nem ? fazem nada", () => {
    salvarPreferenciaDeApoio("atalhosDeTeclado", false);
    const { result } = renderHook(() => useKeyboardShortcuts(), { wrapper: envolver });
    expect(result.current.isEnabled).toBe(false);
    act(() => teclar(document.body, { key: "g" }));
    expect(result.current.gPressed).toBe(false);
    act(() => teclar(document.body, { key: "?" }));
    expect(result.current.showHelp).toBe(false);
  });
});
