import { describe, it, expect } from "vitest";
import { render, act, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, Outlet, useNavigationType } from "react-router-dom";
import { useScrollRestoration } from "@/hooks/useNavigationHelpers";

let containerAtual: HTMLElement;

/** Dashboard: a pagina rola dentro do div marcado, nao na janela. */
function Dashboard() {
  useScrollRestoration();
  return (
    <div data-scroll-container id="rolavel">
      <div style={{ height: 2000 }}>Conteudo do painel</div>
    </div>
  );
}

function Outra() {
  useScrollRestoration();
  return <div>Conquistas</div>;
}

function Layout() {
  const tipo = useNavigationType();
  return (
    <div>
      <span data-testid="tipo">{tipo}</span>
      <Outlet />
    </div>
  );
}

/**
 * jsdom nao calcula layout: scrollHeight/clientHeight valem 0 e o hook acharia
 * que o container nao rola. Simula 2000px de conteudo em 800px de janela.
 */
function simularAltura(el: HTMLElement) {
  Object.defineProperty(el, "scrollHeight", { configurable: true, get: () => 2000 });
  Object.defineProperty(el, "clientHeight", { configurable: true, get: () => 800 });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
}

function montar() {
  document.body.innerHTML = "";
  const router = createMemoryRouter(
    [
      {
        element: <Layout />,
        children: [
          { path: "/", element: <Dashboard /> },
          { path: "/conquistas", element: <Outra /> },
        ],
      },
    ],
    { initialEntries: ["/"], initialIndex: 0 },
  );
  render(<RouterProvider router={router} />);
  containerAtual = document.getElementById("rolavel") as HTMLElement;
  simularAltura(containerAtual);
  return router;
}

// Tempo real: o jsdom (sem pretendToBeVisual) nao executa requestAnimationFrame,
// e o hook agenda salvamento e restauracao nesse mesmo relogio.
const esperar = (ms = 80) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

describe("restauracao de rolagem em container interno", () => {
  it("volta para a posicao do container ao Voltar", async () => {
    const router = montar();

    // Rola o container do Dashboard 600px e deixa o evento ser salvo.
    containerAtual.scrollTop = 600;
    act(() => {
      containerAtual.dispatchEvent(new Event("scroll", { bubbles: true }));
    });
    await esperar();

    await act(async () => {
      await router.navigate("/conquistas");
    });
    expect(screen.getByText("Conquistas")).toBeInTheDocument();

    await act(async () => {
      await router.navigate(-1);
    });
    await esperar(150);

    expect(screen.getByTestId("tipo")).toHaveTextContent("POP");
    const restaurado = document.getElementById("rolavel") as HTMLElement;
    simularAltura(restaurado);
    expect(restaurado.scrollTop).toBe(600);
  });

  it("abre no topo quando a tela e nova (PUSH)", async () => {
    const router = montar();

    containerAtual.scrollTop = 600;
    act(() => {
      containerAtual.dispatchEvent(new Event("scroll", { bubbles: true }));
    });
    await esperar();

    await act(async () => {
      await router.navigate("/conquistas");
    });
    await act(async () => {
      await router.navigate("/");
    });
    await esperar(150);

    expect(screen.getByTestId("tipo")).toHaveTextContent("PUSH");
    expect((document.getElementById("rolavel") as HTMLDivElement).scrollTop).toBe(0);
  });
});
