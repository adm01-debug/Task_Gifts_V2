import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...a: unknown[]) => rpc(...a) },
}));

import ErrorBudget from "@/pages/ErrorBudget";

const bloco = (total: number) => ({
  total,
  success: total,
  failed: 0,
  success_rate_pct: 100,
  budget_total: 1,
  budget_consumed: 0,
  burn_pct: 0,
  status: "healthy",
});

const resposta = (comAutomacao: boolean) => ({
  window_days: 30,
  generated_at: new Date().toISOString(),
  webhook_slo_pct: 99,
  api_slo_pct: 99,
  webhooks: bloco(0),
  external_api: bloco(0),
  timeline: [],
  ...(comAutomacao
    ? { automation_slo_pct: 99, automation: bloco(22227) }
    : {}),
});

const montar = () => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <AccessibilityProvider>
        <MemoryRouter>
          <ErrorBudget />
        </MemoryRouter>
      </AccessibilityProvider>
    </QueryClientProvider>,
  );
};

describe("ErrorBudget — automacao medida pelo cron", () => {
  it("mostra o card de automacao com as execucoes reais quando a RPC devolve o bloco", async () => {
    rpc.mockResolvedValue({ data: resposta(true), error: null });
    montar();

    expect(await screen.findByText("Automação (cron)")).toBeInTheDocument();
    expect(screen.getByText(/22\.227 execuções/)).toBeInTheDocument();
  });

  it("nao inventa o card quando a RPC ainda nao devolve o bloco (front antes da migration)", async () => {
    rpc.mockResolvedValue({ data: resposta(false), error: null });
    montar();

    expect(await screen.findByText("API externa")).toBeInTheDocument();
    expect(screen.queryByText("Automação (cron)")).not.toBeInTheDocument();
  });
});
