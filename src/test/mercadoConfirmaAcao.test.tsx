import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const mutateSpy = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/usePredictionMarkets", () => ({
  predictionKeys: { all: ["prediction"] },
  useTransitionPredictionMarket: () => ({ mutateAsync: mutateSpy, isPending: false }),
}));

import { PredictionAdminRow } from "@/components/prediction/PredictionAdminRow";
import type { PredictionMarketRow } from "@/services/predictionMarketService";

const mercado = {
  id: "m1",
  title: "Copa 2026",
  status: "open",
  locks_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  resolves_at: new Date(Date.now() + 120 * 60 * 1000).toISOString(),
  total_pool: 12400,
  rake_bps: 500,
  options: [{ id: "o1" }, { id: "o2" }],
} as unknown as PredictionMarketRow;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => vi.clearAllMocks());

describe("mercado de predicao confirma antes de travar e anular", () => {
  it("travar mostra nome, apostas e pote e so executa na confirmacao", async () => {
    mutateSpy.mockResolvedValue({ ok: true });
    render(<PredictionAdminRow market={mercado} onSettle={vi.fn()} />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "Travar" }));
    expect(mutateSpy).not.toHaveBeenCalled();
    expect(await screen.findByText(/Travar "Copa 2026"\?/)).toBeInTheDocument();
    expect(screen.getByText(/12\.400 moedas no pote/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Travar$/i }));
    await waitFor(() => expect(mutateSpy).toHaveBeenCalledWith({ marketId: "m1", action: "lock" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(toast.success.mock.calls[0][0]).toContain("Copa 2026");
    expect(toast.success.mock.calls[0][0]).toMatch(/travado/i);
  });

  it("cancelar o dialogo nao chama a mutation", async () => {
    render(<PredictionAdminRow market={mercado} onSettle={vi.fn()} />, { wrapper });
    fireEvent.click(screen.getByRole("button", { name: "Anular" }));
    expect(await screen.findByText(/Anular "Copa 2026"\?/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByText(/Anular "Copa 2026"\?/)).not.toBeInTheDocument());
    expect(mutateSpy).not.toHaveBeenCalled();
  });
});
