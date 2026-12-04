import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useOverlayHistory } from "@/hooks/useOverlayHistory";

describe("useOverlayHistory: Voltar do sistema fecha o overlay", () => {
  const voltar = vi.fn();

  beforeEach(() => {
    vi.spyOn(window.history, "back").mockImplementation(() => {});
    window.history.replaceState({ usr: { chave: "pagina" }, key: "k0", idx: 0 }, "");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    voltar.mockClear();
  });

  it("abrir empilha uma entrada preservando o estado do router", () => {
    const { rerender } = renderHook(({ aberto }) => useOverlayHistory(aberto, voltar), {
      initialProps: { aberto: false },
    });
    rerender({ aberto: true });

    const estado = window.history.state;
    expect(estado.idx).toBe(0);
    expect(estado.key).toBe("k0");
    expect(estado.usr.chave).toBe("pagina");
    expect(estado.usr.overlayBack).toHaveLength(1);
  });

  it("popstate sem a marcacao fecha o overlay", () => {
    const { rerender } = renderHook(({ aberto }) => useOverlayHistory(aberto, voltar), {
      initialProps: { aberto: false },
    });
    rerender({ aberto: true });

    // Voltar de volta para a entrada da pagina: a pilha perde a marcacao.
    window.history.replaceState({ usr: { chave: "pagina" }, key: "k0", idx: 0 }, "");
    act(() => window.dispatchEvent(new PopStateEvent("popstate")));

    expect(voltar).toHaveBeenCalledTimes(1);
  });

  it("overlay aninhado: o popstate do filho nao fecha o pai", () => {
    const pai = vi.fn();
    renderHook(({ aberto }) => useOverlayHistory(aberto, pai, "pai"), { initialProps: { aberto: true } });
    renderHook(({ aberto }) => useOverlayHistory(aberto, voltar, "filho"), { initialProps: { aberto: true } });

    // Pop de volta para a entrada do pai: a marcacao "pai" continua na pilha.
    window.history.replaceState(
      { usr: { overlayBack: ["pai"] }, key: "k1", idx: 1 },
      "",
    );
    act(() => window.dispatchEvent(new PopStateEvent("popstate")));

    expect(pai).not.toHaveBeenCalled();
    expect(voltar).toHaveBeenCalledTimes(1);
  });

  it("fechar pelo X desfaz a entrada criada", () => {
    const { rerender } = renderHook(({ aberto }) => useOverlayHistory(aberto, voltar, "x"), {
      initialProps: { aberto: true },
    });
    rerender({ aberto: false });

    expect(window.history.back).toHaveBeenCalledTimes(1);
  });
});
