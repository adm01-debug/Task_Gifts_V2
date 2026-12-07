import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * Anexo A1: o painel de organizacao mostra um esqueleto com a forma do
 * formulario enquanto carrega, em vez de um texto solto que faz a tela pular
 * quando os campos chegam.
 */

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "admin-1" }, profile: null }) }));
vi.mock("@/hooks/useOrganization", () => ({
  useOrganization: () => ({ data: null, isLoading: true }),
}));
vi.mock("@/hooks/useArquivoDaOrganizacao", () => ({ useUrlDoArquivo: () => null }));
vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

import { OrganizationSettings } from "@/components/admin/OrganizationSettings";

describe("OrganizationSettings no carregamento", () => {
  it("mostra esqueleto acessivel no lugar do texto solto", () => {
    const { container } = render(<OrganizationSettings />);

    expect(screen.getByText("Carregando organização…")).toHaveClass("sr-only");
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(4);
    expect(screen.queryByText("Carregando organização...")).not.toBeInTheDocument();
  });
});
