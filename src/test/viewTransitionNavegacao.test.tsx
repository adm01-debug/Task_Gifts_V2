import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useViewTransition } from "@/hooks/useViewTransition";

const navigate = vi.fn();

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
}));

/** jsdom nao implementa a View Transitions API: cada caso instala a sua. */
const definirStartViewTransition = (valor: unknown) => {
  Object.defineProperty(document, "startViewTransition", { value: valor, configurable: true, writable: true });
};

describe("useViewTransition", () => {
  beforeEach(() => {
    navigate.mockClear();
  });

  afterEach(() => {
    delete (document as unknown as { startViewTransition?: unknown }).startViewTransition;
  });

  it("sem StartViewTransition no navegador, navega na hora e com um argumento so", () => {
    definirStartViewTransition(undefined);
    const { result } = renderHook(() => useViewTransition());

    result.current("/loja");

    expect(navigate).toHaveBeenCalledWith("/loja");
  });

  it("com StartViewTransition, a navegacao so acontece quando o navegador aplica", () => {
    let aplicar: (() => void) | null = null;
    const start = vi.fn((callback: () => void) => {
      aplicar = callback;
      return {
        finished: Promise.resolve(),
        ready: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        skipTransition: () => {},
      };
    });
    definirStartViewTransition(start);
    const { result } = renderHook(() => useViewTransition());

    result.current("/conquistas");

    expect(start).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();

    aplicar!();
    expect(navigate).toHaveBeenCalledWith("/conquistas");
  });

  it("aceita o delta do historico, que e o que o Voltar usa", () => {
    definirStartViewTransition(undefined);
    const { result } = renderHook(() => useViewTransition());

    result.current(-1);

    expect(navigate).toHaveBeenCalledWith(-1);
  });
});
