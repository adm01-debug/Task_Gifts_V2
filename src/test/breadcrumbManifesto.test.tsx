import { useEffect, useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("framer-motion", async () => {
  const React = await import("react");
  const motion = new Proxy(
    {},
    {
      get: () => ({ children, ...rest }: { children?: React.ReactNode }) =>
        React.createElement("div", rest, children),
    }
  );
  return { motion, AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</> };
});

import { GlobalBreadcrumbs } from "@/components/navigation/GlobalBreadcrumbs";
import { BreadcrumbLabelProvider, useBreadcrumbLabel } from "@/contexts/BreadcrumbLabelContext";

function renderEm(rota: string, titulo?: string) {
  function PaginaComTitulo() {
    useBreadcrumbLabel(titulo);
    return <GlobalBreadcrumbs />;
  }
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <BreadcrumbLabelProvider>
        <PaginaComTitulo />
      </BreadcrumbLabelProvider>
    </MemoryRouter>
  );
}
describe("breadcrumb a partir do manifesto de rotas", () => {
  it("mostra a hierarquia de uma rota profunda do admin", () => {
    renderEm("/admin/webhooks");
    expect(screen.getByText("Painel admin")).toBeTruthy();
    expect(screen.getByText("Integrações")).toBeTruthy();
  });

  it("rota /clima/admin exibe Clima e a gestao do clima", () => {
    renderEm("/clima/admin");
    expect(screen.getByText("Pesquisas de clima")).toBeTruthy();
    expect(screen.getByText("Gestao do clima")).toBeTruthy();
  });

  it("detalhe dinamico usa rotulo generico antes e o titulo real depois", () => {
    function PaginaComTitulo() {
      const [titulo, setTitulo] = useState<string | undefined>(undefined);
      useEffect(() => {
        const t = setTimeout(() => setTitulo("Lideranca 101"), 0);
        return () => clearTimeout(t);
      }, []);
      useBreadcrumbLabel(titulo);
      return <GlobalBreadcrumbs />;
    }

    render(
      <MemoryRouter initialEntries={["/trails/abc-123"]}>
        <BreadcrumbLabelProvider>
          <PaginaComTitulo />
        </BreadcrumbLabelProvider>
      </MemoryRouter>
    );

    expect(screen.getByText("Detalhes da trilha")).toBeTruthy();
    return waitFor(() => {
      expect(screen.getByText("Lideranca 101")).toBeTruthy();
      expect(screen.getByText("Trilhas")).toBeTruthy();
    });
  });

  it("rota fora do manifesto nao quebra a renderizacao", () => {
    renderEm("/caminho-que-nao-existe");
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
