import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const historySpy = vi.hoisted(() => vi.fn());

vi.mock("@/services/checkinsService", () => ({
  checkinsService: { getCheckinHistory: historySpy },
}));

import { CheckinHistoryPanel } from "@/components/checkins/CheckinHistoryPanel";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

const checkin = (id: string, completedAt: string, mood: number, notes: string) => ({
  id,
  employee_id: "emp-1",
  manager_id: "ger-1",
  template_id: null,
  scheduled_at: completedAt,
  completed_at: completedAt,
  status: "completed" as const,
  notes,
  action_items: [],
  responses: {},
  mood_rating: mood,
  xp_reward: 50,
  created_at: completedAt,
  updated_at: completedAt,
});

beforeEach(() => {
  historySpy.mockReset();
});

describe("historico de check-ins no detalhe do 1:1", () => {
  it("busca os concluidos do colaborador e mostra data, humor e nota", async () => {
    historySpy.mockResolvedValue([
      checkin("c1", "2026-12-01T10:00:00Z", 5, "Check-in aberto no dialogo"),
      checkin("c2", "2026-11-05T10:00:00Z", 4, "Pediu mais autonomia no CRM"),
    ]);

    render(<CheckinHistoryPanel employeeId="emp-1" excludeId="c1" />, { wrapper });

    expect(await screen.findByText(/05 nov 2026/)).toBeInTheDocument();
    expect(historySpy).toHaveBeenCalledWith("emp-1", 5);
    expect(screen.getByLabelText("Humor: Bem")).toBeInTheDocument();
    expect(screen.getByText("Pediu mais autonomia no CRM")).toBeInTheDocument();
    // o check-in aberto no dialogo nao aparece como historico dele mesmo
    expect(screen.queryByText(/01 dez 2026/)).not.toBeInTheDocument();
  });

  it("avisa quando o colaborador nunca teve 1:1 concluido", async () => {
    historySpy.mockResolvedValue([]);

    render(<CheckinHistoryPanel employeeId="emp-2" />, { wrapper });

    expect(await screen.findByText(/Nenhum check-in concluído com este colaborador ainda/)).toBeInTheDocument();
  });

  it("mostra erro e tenta de novo quando a busca falha", async () => {
    historySpy.mockRejectedValue(new Error("rls"));

    render(<CheckinHistoryPanel employeeId="emp-3" />, { wrapper });

    expect(await screen.findByText(/Não foi possível carregar o histórico/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tentar novamente/i }));
    expect(historySpy).toHaveBeenCalledTimes(2);
  });
});
