import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";

const Sonda = () => {
  const { shortcutGroups, showHelp } = useKeyboardShortcuts();
  const acoes = shortcutGroups.find((g) => g.label === "Ações")?.shortcuts ?? [];
  const nav = shortcutGroups.find((g) => g.label.startsWith("Navegação"))?.shortcuts ?? [];
  return (
    <div>
      <span data-testid="ajuda">{showHelp ? "aberta" : "fechada"}</span>
      <span data-testid="desc-esc">{acoes.find((a) => a.key === "Escape")?.description}</span>
      <span data-testid="tem-b">{nav.some((s) => s.key === "b" && s.description === "Voltar") ? "sim" : "nao"}</span>
    </div>
  );
};

const montar = (rotaInicial = "/destino") => {
  const Pagina = ({ nome }: { nome: string }) => <span>{nome}</span>;
  return createMemoryRouter(
    [
      { path: "/", element: <Sonda /> },
      { path: "/destino", element: <Sonda /> },
      { path: "/origem", element: <Pagina nome="origem" /> },
    ],
    { initialEntries: [rotaInicial === "/destino" ? "/origem" : "/", rotaInicial] },
  );
};

const teclar = (tecla: string) => {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: tecla, bubbles: true }));
  });
};

describe("Atalhos de teclado (etapa 27)", () => {
  it("G seguido de B volta uma vez (history back) e a ajuda nao mente sobre o Esc", async () => {
    const roteador = montar();
    render(<RouterProvider router={roteador} />);
    await screen.findByTestId("desc-esc");
    expect(screen.getByTestId("desc-esc").textContent).toBe("Fechar painel aberto");
    expect(screen.getByTestId("tem-b").textContent).toBe("sim");

    teclar("g");
    teclar("b");
    await vi.waitFor(() => expect(roteador.state.location.pathname).toBe("/origem"));
  });

  it("Esc sem painel aberto nao navega", async () => {
    const roteador = montar();
    render(<RouterProvider router={roteador} />);
    await screen.findByTestId("desc-esc");
    expect(screen.getByTestId("ajuda").textContent).toBe("fechada");
    teclar("Escape");
    expect(roteador.state.location.pathname).toBe("/destino");
  });

  it("Esc fecha a ajuda quando ela esta aberta", async () => {
    const roteador = montar("/");
    render(<RouterProvider router={roteador} />);
    await screen.findByTestId("desc-esc");
    teclar("?");
    await vi.waitFor(() => expect(screen.getByTestId("ajuda").textContent).toBe("aberta"));
    teclar("Escape");
    await vi.waitFor(() => expect(screen.getByTestId("ajuda").textContent).toBe("fechada"));
    expect(roteador.state.location.pathname).toBe("/");
  });
});