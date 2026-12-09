import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const posicao = {
  id: "p1",
  title: "Coordenador de Operações",
  department: "Operações",
  riskLevel: "critical" as const,
  importance: "critical" as const,
  successorCount: 0,
  currentHolder: { name: "Ana" },
};

let posicaoPedida: string | null = null;

vi.mock("@/hooks/useSuccession", () => ({
  useCriticalPositions: () => ({ data: [posicao], isLoading: false }),
  useSuccessionHealth: () => ({
    data: { totalPositions: 4, criticalPositions: 1, coveredPositions: 3, benchStrength: 40 },
    isLoading: false,
  }),
  useSuccessionPlan: (positionId: string | null) => {
    posicaoPedida = positionId;
    return {
      data: positionId
        ? {
            position: posicao,
            successors: [],
            riskAssessment: {
              overallRisk: "high",
              factors: ["Nenhum sucessor pronto"],
              recommendations: ["Mapear sucessores"],
            },
          }
        : undefined,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
  },
}));

import { SuccessionPanel } from "@/components/manager/SuccessionPanel";

describe("Painel de sucessão", () => {
  it("pede o plano do cargo escolhido e mostra o conteúdo", async () => {
    const user = userEvent.setup();
    render(<SuccessionPanel />);

    expect(screen.getAllByText("Coordenador de Operações").length).toBeGreaterThan(0);
    await user.click(screen.getAllByText("Coordenador de Operações")[0]);

    expect(posicaoPedida).toBe("p1");
    expect(await screen.findByText("Mapear sucessores")).toBeInTheDocument();
  });
});
