import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { salvarPreferenciaDeApoio } from "@/lib/gestosDoApp";

const navigate = vi.fn();
const goBack = vi.fn();
vi.mock("@/hooks/useNavigationHelpers", () => ({
  useSmartBack: () => ({ goBack, voltarPorGesto: goBack, canGoBack: true }),
}));
vi.mock("@/hooks/useHaptics", () => ({ useHapticFeedback: () => ({ trigger: vi.fn() }) }));
vi.mock("react-router-dom", async (original) => {
  const real = await original<typeof import("react-router-dom")>();
  return { ...real, useNavigate: () => navigate };
});

const envolver = ({ children }: { children: ReactNode }) => <MemoryRouter>{children}</MemoryRouter>;

const teclar = (alvo: Element, tecla: string, extra: KeyboardEventInit = {}) => {
  act(() => {
    alvo.dispatchEvent(new KeyboardEvent("keydown", { key: tecla, bubbles: true, ...extra }));
  });
};

beforeEach(() => {
  localStorage.clear();
  navigate.mockClear();
  goBack.mockClear();
  salvarPreferenciaDeApoio("atalhosDeTeclado", true);
});

/**
 * Anexo A18: os atalhos G + tecla ignoravam o papel (G + Q mandava qualquer
 * pessoa para uma tela de gestor que responde Acesso Negado) e o Esc nao
 * cancelava o modo quando o foco estava em um campo ou dialogo.
 */
describe("atalhos respeitam o papel (A18)", () => {
  it("sem papel de gestor, G + Q nao existe nem aparece na ajuda", () => {
    const { result } = renderHook(() => useKeyboardShortcuts({ isAdmin: false, isManager: false }), { wrapper: envolver });

    const nav = result.current.shortcutGroups[0].shortcuts;
    expect(nav.some((atalho) => atalho.key === "q")).toBe(false);
    expect(nav.some((atalho) => atalho.key === "b")).toBe(true);

    teclar(document.body, "g");
    teclar(document.body, "q");
    expect(navigate).not.toHaveBeenCalledWith("/quest-builder");
  });

  it("gestor tem G + Q e o atalho leva ao construtor de missoes", () => {
    const { result } = renderHook(() => useKeyboardShortcuts({ isAdmin: false, isManager: true }), { wrapper: envolver });

    expect(result.current.shortcutGroups[0].shortcuts.some((atalho) => atalho.key === "q")).toBe(true);

    teclar(document.body, "g");
    teclar(document.body, "q");
    expect(navigate).toHaveBeenCalledWith("/quest-builder");
  });

  it("atalhos de tela comum continuam disponiveis para todo mundo", () => {
    renderHook(() => useKeyboardShortcuts({ isAdmin: false, isManager: false }), { wrapper: envolver });

    teclar(document.body, "g");
    teclar(document.body, "t");
    expect(navigate).toHaveBeenCalledWith("/trails");
  });
});

describe("Esc cancela o modo G (A18)", () => {
  it("Esc desarma o G mesmo com o foco em um campo de texto", () => {
    const { result } = renderHook(() => useKeyboardShortcuts(), { wrapper: envolver });
    const campo = document.createElement("input");
    document.body.appendChild(campo);

    teclar(document.body, "g");
    expect(result.current.gPressed).toBe(true);

    teclar(campo, "Escape");
    expect(result.current.gPressed).toBe(false);

    // A proxima letra digitada no campo nao troca de tela.
    teclar(campo, "t");
    expect(navigate).not.toHaveBeenCalledWith("/trails");
    campo.remove();
  });

  it("Esc desarma o G dentro de um dialogo aberto", () => {
    const { result } = renderHook(() => useKeyboardShortcuts(), { wrapper: envolver });
    const dialogo = document.createElement("div");
    dialogo.setAttribute("role", "dialog");
    const texto = document.createElement("p");
    dialogo.appendChild(texto);
    document.body.appendChild(dialogo);

    teclar(document.body, "g");
    teclar(texto, "Escape");
    expect(result.current.gPressed).toBe(false);
    dialogo.remove();
  });
});
