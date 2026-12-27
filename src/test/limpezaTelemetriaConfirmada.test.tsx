import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const espiao = vi.hoisted(() => ({
  deleteQuery: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: espiao.from },
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), warning: vi.fn() }),
}));

vi.mock("@/components/rbac/ProtectedRoute", () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/PageWrapper", () => ({
  PageWrapper: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/admin/telemetry/TelemetryCharts", () => ({ TelemetryCharts: () => null }));
vi.mock("@/components/admin/telemetry/TelemetryStatsCards", () => ({ TelemetryStatsCards: () => null }));
vi.mock("@/components/admin/telemetry/TopOffendersCard", () => ({ TopOffendersCard: () => null }));
vi.mock("@/components/admin/telemetry/TelemetriaDeNavegacao", () => ({ TelemetriaDeNavegacao: () => null }));
vi.mock("@/components/admin/telemetry/TelemetryTable", () => ({ TelemetryTable: () => <div>tabela-telemetria</div> }));
vi.mock("@/components/admin/telemetry/SatisfacaoPorRotaCard", () => ({ SatisfacaoPorRotaCard: () => null }));

vi.mock("jspdf", () => ({ default: class { save() { /* noop */ } } }));
vi.mock("jspdf-autotable", () => ({ default: () => {} }));

import AdminTelemetria from "@/pages/AdminTelemetria";

function renderPagina() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AdminTelemetria />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Limpeza da telemetria pede confirmação", () => {
  beforeEach(() => {
    espiao.deleteQuery.mockReset();
    espiao.deleteQuery.mockResolvedValue({ error: null });
    espiao.from.mockReset();
    espiao.from.mockImplementation(() => {
      const consulta: Record<string, unknown> = {
        select: () => consulta,
        gte: () => consulta,
        lte: () => consulta,
        eq: () => consulta,
        order: () => consulta,
        limit: () => Promise.resolve({ data: [], error: null }),
        delete: () => ({ lt: espiao.deleteQuery }),
      };
      return consulta;
    });
  });

  afterEach(() => vi.clearAllMocks());

  it("clicar em Limpar +7d não apaga nada antes da confirmação", async () => {
    renderPagina();
    const botao = await screen.findByRole("button", { name: /Limpar \+7d/i });
    fireEvent.click(botao);

    expect(await screen.findByText(/Apagar a telemetria com mais de 7 dias/i)).toBeInTheDocument();
    expect(espiao.deleteQuery).not.toHaveBeenCalled();
  });

  it("confirmar apaga a telemetria com mais de 7 dias", async () => {
    renderPagina();
    fireEvent.click(await screen.findByRole("button", { name: /Limpar \+7d/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Apagar telemetria antiga/i }));

    await waitFor(() => expect(espiao.deleteQuery).toHaveBeenCalledTimes(1));
    expect(espiao.from).toHaveBeenCalledWith("query_telemetry");
  });
});
