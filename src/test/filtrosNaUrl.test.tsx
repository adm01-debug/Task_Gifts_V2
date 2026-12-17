import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

/**
 * Etapa 38: filtro de tela vira link. O estado sai do useState (que morre no
 * remount de `key={location.pathname}`) e passa a viver na query string.
 */

import { useUrlState } from "@/hooks/useUrlState";

function TelaDaUrl() {
  const [valor, definir] = useUrlState("aba", "all", ["all", "x"] as const);
  return (
    <div>
      <p data-testid="valor">{valor}</p>
      <button onClick={() => definir("x")}>Trocar</button>
    </div>
  );
}

describe("filtro na URL", () => {
  it("useUrlState le o valor da query string", () => {
    const router = createMemoryRouter([{ path: "/", element: <TelaDaUrl /> }], {
      initialEntries: ["/?aba=x"],
    });
    render(<RouterProvider router={router} />);
    expect(screen.getByTestId("valor")).toHaveTextContent("x");
  });

  it("valor fora da lista valida cai no padrao", () => {
    const router = createMemoryRouter([{ path: "/", element: <TelaDaUrl /> }], {
      initialEntries: ["/?aba=valor-invalido"],
    });
    render(<RouterProvider router={router} />);
    expect(screen.getByTestId("valor")).toHaveTextContent("all");
  });

  it("trocar o filtro escreve na URL sem empilhar historico", async () => {
    const router = createMemoryRouter([{ path: "/", element: <TelaDaUrl /> }], {
      initialEntries: ["/"],
    });
    render(<RouterProvider router={router} />);
    await userEvent.click(screen.getByRole("button", { name: "Trocar" }));
    expect(router.state.location.search).toBe("?aba=x");
    expect(router.state.historyAction).toBe("REPLACE");
  });
});
