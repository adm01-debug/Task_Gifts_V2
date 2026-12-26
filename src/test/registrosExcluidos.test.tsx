import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const servico = vi.hoisted(() => ({ listar: vi.fn(), restaurar: vi.fn() }));
vi.mock("@/services/registrosExcluidosService", () => ({
  TAMANHO_PAGINA_EXCLUIDOS: 50,
  registrosExcluidosService: servico,
}));

import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import RegistrosExcluidos from "@/pages/RegistrosExcluidos";

const linha = {
  id: 7,
  tabela: "sales_campaigns",
  registro_id: "x",
  rotulo: "Natal",
  excluido_em: "2026-12-26T12:00:00Z",
  excluido_por_nome: "Bia",
  em_cascata: false,
  restauravel: true,
  restaurado_em: null,
};

function abrir() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AccessibilityProvider>
          <RegistrosExcluidos />
        </AccessibilityProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Registros excluídos", () => {
  beforeEach(() => vi.clearAllMocks());

  it("mostra quem excluiu e só restaura depois de confirmar", async () => {
    servico.listar.mockResolvedValue([linha]);
    servico.restaurar.mockResolvedValue(1);
    const user = userEvent.setup();
    abrir();
    expect(await screen.findByText("Sales campaigns: Natal")).toBeInTheDocument();
    expect(screen.getByText(/Bia, em/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Restaurar" }));
    expect(servico.restaurar).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Confirmar restauração" }));
    await waitFor(() => expect(servico.restaurar).toHaveBeenCalledWith(7));
  });

  it("vazio e erro são estados diferentes", async () => {
    servico.listar.mockResolvedValueOnce([]);
    abrir();
    expect(await screen.findByText("Nenhum registro excluído")).toBeInTheDocument();
  });

  it("erro de carga não vira lista vazia", async () => {
    servico.listar.mockRejectedValue(new Error("x"));
    abrir();
    expect(await screen.findByText("Não foi possível carregar os registros excluídos")).toBeInTheDocument();
  });
});
