import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";

const espiao = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: espiao.rpc },
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), warning: vi.fn() }),
}));

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

vi.mock("@/services/slaTargetsService", () => ({
  slaTargetsService: { list: vi.fn().mockResolvedValue([]), create: vi.fn(), remove: vi.fn() },
}));

import IncidentMetrics from "@/pages/IncidentMetrics";

function renderPagina() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AccessibilityProvider>
        <MemoryRouter>
          <IncidentMetrics />
        </MemoryRouter>
      </AccessibilityProvider>
    </QueryClientProvider>,
  );
}

describe("IncidentMetrics: falha ao carregar tem saída", () => {
  beforeEach(() => espiao.rpc.mockReset());

  it("mostra o erro e recarrega ao tentar de novo", async () => {
    espiao.rpc.mockResolvedValueOnce({ data: null, error: { message: "RPC indisponível" } });
    renderPagina();

    expect(await screen.findByText(/Não foi possível carregar os incidentes/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tentar novamente/i })).toBeInTheDocument();

    espiao.rpc.mockResolvedValueOnce({ data: [], error: null });
    fireEvent.click(screen.getByRole("button", { name: /Tentar novamente/i }));

    await waitFor(() => expect(screen.getByText(/Sem incidentes no per.odo/i)).toBeInTheDocument());
    expect(espiao.rpc).toHaveBeenCalledTimes(2);
  });
});
