import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const estado: { tipo: "erro" | "vazia" | "ok" } = { tipo: "erro" };
const refetchSpy = vi.fn();

vi.mock("@/hooks/useSalesCampaigns", () => ({
  useSalesCampaign: () => ({
    campaign:
      estado.tipo === "ok"
        ? { id: "c1", name: "Campanha de teste", target_global: 100, progress_global: 10, status: "active", created_at: null, ends_at: null }
        : undefined,
    participants: [],
    myParticipation: undefined,
    isLoading: false,
    isError: estado.tipo === "erro",
    refetch: refetchSpy,
    accept: vi.fn(),
    decline: vi.fn(),
    logProgress: vi.fn(),
    isLoggingProgress: false,
    bulkEnroll: vi.fn(),
    isBulkEnrolling: false,
  }),
}));

vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ isAdmin: false, hasRole: () => false }) }));
vi.mock("@/contexts/BreadcrumbLabelContext", () => ({ useBreadcrumbLabel: vi.fn() }));
vi.mock("@/components/navigation/BackLink", () => ({ BackLink: () => <a href="/campanhas">Voltar</a> }));
vi.mock("@/components/campaigns/CampaignProgressChart", () => ({ CampaignProgressChart: () => null }));
vi.mock("@/components/campaigns/CampaignImportDialog", () => ({ CampaignImportDialog: () => null }));
vi.mock("@/components/campaigns/CampaignImportHistory", () => ({ CampaignImportHistory: () => null }));
vi.mock("@/components/campaigns/CampaignTeamsPanel", () => ({ CampaignTeamsPanel: () => null }));
vi.mock("@/components/campaigns/CampaignGoalBetPanel", () => ({ CampaignGoalBetPanel: () => null }));

import SalesCampaignDetail from "@/pages/SalesCampaignDetail";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/campanhas/c1"]}>
        <Routes>
          <Route path="/campanhas/:id" element={<SalesCampaignDetail />} />
          <Route path="/campanhas" element={<div>lista de campanhas</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Campanha - etapa 120", () => {
  beforeEach(() => {
    refetchSpy.mockClear();
  });

  it("quando a busca falha, mostra aviso com saida em vez de esqueleto eterno", () => {
    estado.tipo = "erro";
    renderizar();
    expect(screen.getByText("Não foi possível carregar a campanha")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Ver campanhas/i }).getAttribute("href")).toBe("/campanhas");
  });

  it("'Tentar novamente' refaz a busca da campanha", () => {
    estado.tipo = "erro";
    renderizar();
    fireEvent.click(screen.getByRole("button", { name: /Tentar novamente/i }));
    expect(refetchSpy).toHaveBeenCalled();
  });

  it("quando a campanha nao existe, diz campanha nao encontrada", () => {
    estado.tipo = "vazia";
    renderizar();
    expect(screen.getByText("Campanha não encontrada")).toBeTruthy();
    expect(screen.queryByText("Não foi possível carregar a campanha")).toBeNull();
  });
});
