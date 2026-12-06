import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, Outlet, Link, useLocation } from "react-router-dom";
import { useNavigationGuard } from "@/hooks/useNavigationGuard";

/**
 * Etapa 200: sair pelo menu/Voltar com formulario sujo perdia o texto digitado
 * sem aviso. Este teste prova o bloqueio da navegacao interna (o beforeunload
 * ja era coberto por useUnsavedChanges.test.tsx).
 */

function FormularioSujo({ sujo }: { sujo: boolean }) {
  const { confirmDialog } = useNavigationGuard({ isDirty: sujo });
  return (
    <div>
      <p>formulario</p>
      {confirmDialog}
    </div>
  );
}

function Destino() {
  const { pathname } = useLocation();
  return <p>destino:{pathname}</p>;
}

function montar(sujo: boolean) {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: <Outlet />,
        children: [
          { index: true, element: <FormularioSujo sujo={sujo} /> },
          { path: "outra", element: <Destino /> },
        ],
      },
    ],
    { initialEntries: ["/"] },
  );
  render(
    <RouterProvider router={router}>
      <Link to="/outra">ir para outra</Link>
    </RouterProvider>,
  );
  return router;
}

describe("useNavigationGuard (etapa 200)", () => {
  it("bloqueia a navegacao interna e pergunta antes de descartar", async () => {
    const router = montar(true);

    await router.navigate("/outra");

    await waitFor(() => {
      expect(screen.getByText(/sair sem salvar/i)).toBeTruthy();
    });
    expect(router.state.location.pathname).toBe("/");
  });

  it("nao pergunta nada quando o formulario esta limpo", async () => {
    const router = montar(false);

    await router.navigate("/outra");

    await waitFor(() => {
      expect(screen.getByText("destino:/outra")).toBeTruthy();
    });
    expect(screen.queryByText(/sair sem salvar/i)).toBeNull();
  });

  it("cancelar mantem a pessoa na tela e o texto intacto", async () => {
    const router = montar(true);

    await router.navigate("/outra");
    await waitFor(() => expect(screen.getByText(/sair sem salvar/i)).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: /continuar editando/i }));

    await waitFor(() => {
      expect(screen.queryByText(/sair sem salvar/i)).toBeNull();
    });
    expect(router.state.location.pathname).toBe("/");
    expect(screen.getByText("formulario")).toBeTruthy();
  });
});
