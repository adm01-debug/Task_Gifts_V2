import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useOverlayHistory, consumiuGestoDeVoltar } from "@/hooks/useOverlayHistory";

describe("useOverlayHistory: Voltar do sistema fecha o overlay", () => {
  const voltar = vi.fn();

  beforeEach(() => {
    vi.spyOn(window.history, "back").mockImplementation(() => {});
    window.history.replaceState({ usr: { chave: "pagina" }, key: "k0", idx: 0 }, "");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    voltar.mockClear();
    window.history.replaceState(null, "", "/");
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

  it("overlay que continua aberto depois do Voltar ignora os popstates seguintes", () => {
    // Formulario com texto: o Voltar pede confirmacao e o dialogo segue aberto.
    // Fechar a confirmacao gera outro popstate, que nao pode pedir de novo.
    renderHook(() => useOverlayHistory(true, voltar));

    window.history.replaceState({ usr: { chave: "pagina" }, key: "k0", idx: 0 }, "");
    act(() => window.dispatchEvent(new PopStateEvent("popstate")));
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

  it("fechar e navegar no mesmo passo nao deixa Voltar fantasma", () => {
    // Usado pelo item da gaveta "Mais": a entrada do overlay sai antes da
    // navegacao, senao o proximo Voltar cairia numa rota ja coberta.
    const { rerender } = renderHook(({ aberto }) => useOverlayHistory(aberto, voltar, "nav"), {
      initialProps: { aberto: true },
    });
    expect(window.history.state.usr.overlayBack).toEqual(["nav"]);

    // O router ja trocou para a rota nova quando o efeito de fechamento roda.
    window.history.replaceState(
      { usr: { overlayBack: ["nav"] }, key: "k9", idx: 1, navegou: true },
      "",
      "/goals",
    );
    rerender({ aberto: false });

    // jsdom nao anda o history: a entrada do overlay sai direto do estado do
    // router, preservando idx/key e a rota nova (sem back atrasado).
    expect(window.history.back).not.toHaveBeenCalled();
    expect(window.history.state).toMatchObject({ idx: 1, navegou: true });
    expect(window.history.state.usr.overlayBack).toEqual([]);

    // Voltar consumido pela entrada do overlay: o swipe nao sai da pagina.
    expect(consumiuGestoDeVoltar()).toBe(true);
  });

  it("fechar pelo X desfaz a entrada criada", () => {
    const { rerender } = renderHook(({ aberto }) => useOverlayHistory(aberto, voltar, "x"), {
      initialProps: { aberto: true },
    });
    rerender({ aberto: false });

    expect(window.history.back).toHaveBeenCalledTimes(1);
  });
});
