import { useEffect } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate, type NavigateFunction } from "react-router-dom";
import { useScrollRestoration } from "@/hooks/useNavigationHelpers";

// O store fica no modulo; o teste limpa entre casos e usa as MESMAS chaves.
type Store = Map<string, { window: number; container: number }>;
const globalComMap = globalThis as unknown as { __posicoesRolagem?: Store };

let navegar: NavigateFunction;

function Tela({ nome }: { nome: string }) {
  const { key } = useLocation();
  useScrollRestoration();
  return <div data-testid={nome} data-chave={key}>{nome}</div>;
}

function Rotas() {
  // O teste precisa do navigate fora da arvore; guardar em ref evita assinar
  // a variavel durante o render (regra react-hooks).
  const nav = useNavigate();
  useEffect(() => {
    navegar = nav;
  }, [nav]);
  return (
    <Routes>
      <Route path="/" element={<Tela nome="loja" />} />
      <Route path="/item" element={<Tela nome="item" />} />
    </Routes>
  );
}

const proximoFrame = () =>
  act(async () => {
    for (let i = 0; i < 3; i += 1) {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    }
  });

describe("restauracao de rolagem", () => {
  let scrollTo: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    globalComMap.__posicoesRolagem?.clear();
    scrollTo = vi.fn();
    Object.defineProperty(window, "scrollTo", { value: scrollTo, writable: true, configurable: true });
    Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });
    Object.defineProperty(document.documentElement, "scrollHeight", { value: 5000, writable: true, configurable: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("abre no topo quando a navegacao e nova (PUSH)", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Rotas />
      </MemoryRouter>,
    );
    scrollTo.mockClear();

    await act(async () => {
      navegar("/item");
    });
    await proximoFrame();

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("salva a posicao de cada entrada do historico", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Rotas />
      </MemoryRouter>,
    );
    Object.defineProperty(window, "scrollY", { value: 640, writable: true, configurable: true });

    await act(async () => {
      window.dispatchEvent(new Event("scroll"));
    });
    await proximoFrame();

    const salvas = [...(globalComMap.__posicoesRolagem?.values() ?? [])];
    expect(salvas.some((p) => p.window === 640)).toBe(true);
  });

  it("ao Voltar (POP) restaura a posicao salva daquela entrada", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router-dom");
    const router = createMemoryRouter(
      [
        { path: "/", element: <Tela nome="loja" /> },
        { path: "/item", element: <Tela nome="item" /> },
      ],
      { initialEntries: ["/", "/item"], initialIndex: 1 },
    );

    render(<RouterProvider router={router} />);
    await proximoFrame();

    // A entrada da Loja fica no historico atras do item; guarda a posicao nela.
    const item = screen.getByTestId("item");
    expect(item).toBeTruthy();

    await act(async () => {
      await router.navigate(-1);
    });
    await proximoFrame();

    const chaveLoja = screen.getByTestId("loja").getAttribute("data-chave");
    expect(chaveLoja).toBeTruthy();

    // Volta para o item e depois para a Loja, agora com posicao salva.
    await act(async () => {
      await router.navigate(1);
    });
    await proximoFrame();
    globalComMap.__posicoesRolagem?.set(chaveLoja as string, { window: 1500, container: 0 });
    scrollTo.mockClear();

    await act(async () => {
      await router.navigate(-1);
    });
    await proximoFrame();

    expect(scrollTo).toHaveBeenCalledWith(0, 1500);
  });

  it("navegar para uma tela nova apaga a posicao antiga daquela entrada", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router-dom");
    const router = createMemoryRouter(
      [
        { path: "/", element: <Tela nome="loja" /> },
        { path: "/item", element: <Tela nome="item" /> },
      ],
      { initialEntries: ["/"], initialIndex: 0 },
    );

    render(<RouterProvider router={router} />);
    await proximoFrame();
    const chaveLoja = screen.getByTestId("loja").getAttribute("data-chave") as string;

    // Posicao de uma visita anterior a essa mesma entrada (historico reaproveitado).
    globalComMap.__posicoesRolagem?.set(chaveLoja, { window: 900, container: 0 });

    await act(async () => {
      await router.navigate("/item");
    });
    await proximoFrame();

    await act(async () => {
      await router.navigate(-1);
    });
    await proximoFrame();

    // Abriu como tela nova (PUSH sem posicao salva): topo, nao a visita anterior.
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  // Plano de navegacao 37/24/68: trocar ?tab, filtro ou abrir modal na mesma
  // tela nao pode jogar a pagina para o topo.
  it.each([
    ["push de query", "/?item=1", { replace: false }],
    ["replace de query", "/?tab=historico", { replace: true }],
    ["push so de state (modal no historico)", "/", { state: { tgModal: "busca" } }],
  ])("mantem a rolagem na mesma tela: %s", async (_caso, destino, opcoes) => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Rotas />
      </MemoryRouter>,
    );
    Object.defineProperty(window, "scrollY", { value: 640, writable: true, configurable: true });
    scrollTo.mockClear();

    await act(async () => {
      navegar(destino, opcoes);
    });
    await proximoFrame();

    expect(scrollTo).not.toHaveBeenCalled();
    const chave = screen.getByTestId("loja").getAttribute("data-chave") as string;
    expect(globalComMap.__posicoesRolagem?.get(chave)?.window).toBe(640);
  });

  it("perfil de outra pessoa (?user=) abre no topo", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Rotas />
      </MemoryRouter>,
    );
    scrollTo.mockClear();

    await act(async () => {
      navegar("/?user=colega");
    });
    await proximoFrame();

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("pagina nova de uma lista (?page=) continua abrindo no topo", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Rotas />
      </MemoryRouter>,
    );
    scrollTo.mockClear();

    await act(async () => {
      navegar("/?page=2", { replace: true });
    });
    await proximoFrame();

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });
});
