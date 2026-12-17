import { act, render, screen, fireEvent } from "@testing-library/react";
import { useEffect, useState } from "react";
import { Link, Routes, Route, createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { NavigationGuardProvider, useNavigationGuardContext } from "@/contexts/NavigationGuardContext";

/**
 * A guarda de alteracoes nao salvas precisa pegar tambem navegacoes que nao
 * sao o Voltar do app: link da sidebar, breadcrumb e Voltar do navegador.
 */

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
  triggerHaptic: vi.fn(),
}));

function Formulario({ sujar = true }: { sujar?: boolean }) {
  const { registrarInterceptador, continuarNavegacao, cancelarNavegacao } = useNavigationGuardContext();
  const [dirty, setDirty] = useState(sujar);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!dirty) return;
    return registrarInterceptador(() => setAberto(true));
  }, [dirty, registrarInterceptador]);

  if (!aberto) {
    return (
      <div>
        <p>formulario</p>
        {!dirty && <p>formulario limpo</p>}
        <button onClick={() => setDirty(true)}>digitar</button>
      </div>
    );
  }

  return (
    <div>
      <p>confirmar descarte</p>
      <button
        onClick={() => {
          setAberto(false);
          setDirty(false);
        }}
      >
        ficar
      </button>
      <button
        onClick={() => {
          setAberto(false);
          setDirty(false);
          continuarNavegacao();
        }}
      >
        descartar
      </button>
      <button
        onClick={() => {
          setAberto(false);
          cancelarNavegacao();
        }}
      >
        cancelar
      </button>
    </div>
  );
}

function montar({ sujar = true }: { sujar?: boolean } = {}) {
  const router = createMemoryRouter(
    [
      {
        path: "*",
        element: (
          <NavigationGuardProvider>
            <Routes>
              <Route path="/" element={<><Link to="/form">abrir formulario</Link><p>inicio</p></>} />
              <Route path="/form" element={<><Link to="/">link para inicio</Link><Formulario sujar={sujar} /></>} />
            </Routes>
          </NavigationGuardProvider>
        ),
      },
    ],
    { initialEntries: ["/", "/form"] },
  );
  render(<RouterProvider router={router} />);
  return { router };
}

describe("NavigationGuardProvider com data router", () => {
  it("formulario limpo navega pelo link sem perguntar", async () => {
    montar({ sujar: false });
    fireEvent.click(await screen.findByRole("link", { name: "link para inicio" }));
    expect(await screen.findByText("inicio")).toBeInTheDocument();
    expect(screen.queryByText("confirmar descarte")).toBeNull();
  });

  it("link do router com alteracao pendente abre a confirmacao e nao navega", async () => {
    montar();
    fireEvent.click(await screen.findByRole("link", { name: "link para inicio" }));
    expect(await screen.findByText("confirmar descarte")).toBeInTheDocument();
    expect(screen.queryByText("inicio")).toBeNull();
  });

  it("Voltar do navegador com alteracao pendente abre a confirmacao", async () => {
    const montagem = montar();
    await screen.findByText("formulario");
    act(() => {
      montagem.router.navigate(-1);
    });
    expect(await screen.findByText("confirmar descarte")).toBeInTheDocument();
    expect(screen.queryByText("inicio")).toBeNull();
  });

  it("descartar conclui a navegacao pedida pelo link", async () => {
    montar();
    fireEvent.click(await screen.findByRole("link", { name: "link para inicio" }));
    await screen.findByText("confirmar descarte");
    fireEvent.click(screen.getByRole("button", { name: "descartar" }));
    expect(await screen.findByText("inicio")).toBeInTheDocument();
  });

  it("cancelar volta a barrar a saida", async () => {
    montar();
    fireEvent.click(await screen.findByRole("link", { name: "link para inicio" }));
    await screen.findByText("confirmar descarte");
    fireEvent.click(screen.getByRole("button", { name: "cancelar" }));

    expect(await screen.findByText("formulario")).toBeInTheDocument();
    expect(screen.queryByText("inicio")).toBeNull();

    // A guarda continua de pe: novo clique barra de novo.
    fireEvent.click(screen.getByRole("link", { name: "link para inicio" }));
    expect(await screen.findByText("confirmar descarte")).toBeInTheDocument();
  });
});
