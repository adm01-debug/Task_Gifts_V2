import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { revisar } = vi.hoisted(() => ({ revisar: vi.fn() }));

vi.mock("@/services/purchaseGovernanceService", () => ({
  purchaseGovernanceService: {
    getTrail: () => Promise.resolve([]),
    analyzeRisk: vi.fn(),
    review: (...args: unknown[]) => revisar(...args),
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { PurchaseGovernanceDialog } from "@/components/shop-admin/PurchaseGovernanceDialog";

const compra: Record<string, unknown> = {
  id: "p1",
  status: "pending",
  total_coins: 450,
  risk_level: "low",
  risk_factors: [],
  requires_dual_approval: false,
  first_approver_id: null,
  reward: { name: "Caneca" },
  profile: { display_name: "Maria Silva", email: "maria@promo.com" },
};

function renderDialog(purchase: Record<string, unknown> = compra) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PurchaseGovernanceDialog purchase={purchase as never} open onOpenChange={() => {}} />
    </QueryClientProvider>
  );
}

describe("governança do resgate pede confirmação", () => {
  beforeEach(() => {
    revisar.mockReset();
    revisar.mockResolvedValue({ status: "cancelled", awaiting_second_approval: false });
  });

  it("estorno sem motivo não chama a decisão", async () => {
    renderDialog();
    fireEvent.click(screen.getByRole("button", { name: /cancelar e estornar/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("alert").textContent).toMatch(/motivo/i);
    expect(revisar).not.toHaveBeenCalled();
  });

  it("estorno com motivo mostra nome e valor antes de executar", async () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText(/motivo/i), {
      target: { value: "Item danificado no estoque" },
    });
    fireEvent.click(screen.getByRole("button", { name: /cancelar e estornar/i }));
    const resumo = await screen.findByText(/450 moedas para Maria Silva/i);
    expect(resumo).toBeInTheDocument();
    expect(revisar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /estornar moedas/i }));
    await waitFor(() => expect(revisar).toHaveBeenCalledTimes(1));
    expect(revisar.mock.calls[0][0]).toBe("p1");
    expect(revisar.mock.calls[0][1]).toBe("cancel");
  });

  it("marcar como entregue pede confirmação e cita colaborador", async () => {
    revisar.mockResolvedValue({ status: "delivered", awaiting_second_approval: false });
    renderDialog({ ...compra, status: "approved" });
    fireEvent.click(screen.getByRole("button", { name: /^marcar como entregue$/i }));
    expect(await screen.findByText(/não pode ser aprovado, entregue ou estornado/i)).toBeInTheDocument();
    expect(revisar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^marcar como entregue$/i }));
    await waitFor(() => expect(revisar).toHaveBeenCalledTimes(1));
    expect(revisar.mock.calls[0][1]).toBe("deliver");
  });
});
