import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const papéis = vi.hoisted(() => ({ isAdmin: false, isManager: false }));

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: papéis.isAdmin, isManager: papéis.isManager }),
}));
vi.mock("@/components/LanguageSelector", () => ({ LanguageSelector: () => null }));

import { SidebarFooter } from "@/components/sidebar/SidebarFooter";

function montar() {
  return render(
    <MemoryRouter>
      <SidebarFooter collapsed={false} />
    </MemoryRouter>,
  );
}

describe("SidebarFooter — atalho de Segurança segue o minRole da rota (etapa 69)", () => {
  beforeEach(() => {
    papéis.isAdmin = false;
    papéis.isManager = false;
  });

  it("colaborador não vê o atalho de Segurança", () => {
    montar();
    expect(screen.queryByRole("link", { name: "Segurança" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Configurações" })).toBeInTheDocument();
  });

  it("gestor também não vê (/security exige admin)", () => {
    papéis.isManager = true;
    montar();
    expect(screen.queryByRole("link", { name: "Segurança" })).not.toBeInTheDocument();
  });

  it("admin vê o atalho apontando para /security", () => {
    papéis.isAdmin = true;
    montar();
    expect(screen.getByRole("link", { name: "Segurança" })).toHaveAttribute("href", "/security");
  });
});
