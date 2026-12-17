import { render, renderHook, act } from "@testing-library/react";
import { MemoryRouter, createMemoryRouter, RouterProvider, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { useSmartBack, useTelemetriaDeVoltarDoNavegador } from "@/hooks/useNavigationHelpers";
import { eventosNaFila, limparEventos, padraoDaRota, track } from "@/lib/trackEventos";

/**
 * Etapa 183: mede o Voltar. Aceite: com historico => nav_back
 * used_fallback=false e navigate(-1); sem historico => true e o fallback;
 * botao e gesto geram `method` distinto.
 */

const navegue = vi.fn();
vi.mock("react-router-dom", async () => {
  const real = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...real, useNavigate: () => navegue };
});

let podeSair = false;
vi.mock("@/contexts/NavigationGuardContext", () => ({
  useNavigationGuardContext: () => ({ tentarSaida: () => podeSair }),
}));

const eventos = () => eventosNaFila().filter((e) => e.evento === "nav_back");

describe("nav_back (etapa 183)", () => {
  beforeEach(() => {
    limparEventos();
    navegue.mockClear();
    podeSair = false;
    vi.unstubAllEnvs();
  });

  it("com historico: used_fallback=false, method button e navigate(-1)", () => {
    const { result } = renderHook(() => useSmartBack(), {
      wrapper: ({ children }) => (
        <MemoryRouter initialEntries={[{ pathname: "/loja", key: "/loja__h1" }]}>{children}</MemoryRouter>
      ),
    });
    act(() => result.current.goBack());

    expect(navegue).toHaveBeenCalledWith(-1);
    expect(eventos()).toHaveLength(1);
    expect(eventos()[0].dados).toMatchObject({ method: "button", used_fallback: false, from: "/loja" });
  });

  it("sem historico: used_fallback=true e vai para a rota de reserva", () => {
    const { result } = renderHook(() => useSmartBack("/trails"), {
      wrapper: ({ children }) => <MemoryRouter initialEntries={["/loja"]}>{children}</MemoryRouter>,
    });
    act(() => result.current.goBack());

    expect(navegue).toHaveBeenCalledWith("/trails");
    expect(eventos()[0].dados).toMatchObject({ method: "button", used_fallback: true, to: "/trails" });
  });

  it("gesto de borda gera method swipe, nao button", () => {
    const { result } = renderHook(() => useSmartBack(), {
      wrapper: ({ children }) => (
        <MemoryRouter initialEntries={[{ pathname: "/feed", key: "/feed__h2" }]}>{children}</MemoryRouter>
      ),
    });
    act(() => result.current.voltarPorGesto());

    expect(navegue).toHaveBeenCalledWith(-1);
    expect(eventos()[0].dados.method).toBe("swipe");
  });

  it("guarda ativa nao emite evento nem navega", () => {
    podeSair = true;
    const { result } = renderHook(() => useSmartBack(), {
      wrapper: ({ children }) => (
        <MemoryRouter initialEntries={[{ pathname: "/loja", key: "/loja__h3" }]}>{children}</MemoryRouter>
      ),
    });
    act(() => result.current.goBack());

    expect(navegue).not.toHaveBeenCalled();
    expect(eventos()).toEqual([]);
  });

  it("popstate do navegador emite method browser com de/para", async () => {
    function Tela() {
      useTelemetriaDeVoltarDoNavegador();
      const navegar = useNavigate();
      return (
        <button type="button" onClick={() => navegar(-1)}>
          voltar do navegador
        </button>
      );
    }
    const roteador = createMemoryRouter([{ path: "*", element: <Tela /> }], {
      initialEntries: ["/", "/feed"],
      initialIndex: 1,
    });
    // MemoryRouter puro usa o useNavigate mockado; aqui o router de verdade
    // executa o POP que o botao do aparelho dispara.
    render(<RouterProvider router={roteador} />);
    await act(async () => {
      roteador.navigate(-1);
      await new Promise((r) => setTimeout(r, 20));
    });

    const doNavegador = eventos().find((e) => e.dados.method === "browser");
    expect(doNavegador).toBeDefined();
    expect(doNavegador!.dados).toMatchObject({ method: "browser", from: "/feed", to: "/" });
  });

  it("o kill-switch VITE_ENABLE_ANALYTICS=false silencia os eventos", () => {
    vi.stubEnv("VITE_ENABLE_ANALYTICS", "false");
    track("nav_back", { method: "button" });
    expect(eventos()).toEqual([]);
  });

  it("padraoDaRota troca ids por :id e descarta query", () => {
    expect(padraoDaRota("/trails/abc123def456ghi789jkl")).toBe("/trails/:id");
    expect(padraoDaRota("/campanhas/42?tab=x")).toBe("/campanhas/:id");
    expect(padraoDaRota("/loja")).toBe("/loja");
    expect(padraoDaRota("/")).toBe("/");
  });
});
