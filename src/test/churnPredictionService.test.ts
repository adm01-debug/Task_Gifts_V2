import { beforeEach, describe, expect, it, vi } from "vitest";
import { churnPredictionService } from "@/services/churnPredictionService";

const dep = vi.hoisted(() => ({
  invokeEdgeSafe: vi.fn(),
  apiError: vi.fn(),
}));

vi.mock("@/lib/requestId", () => ({ invokeEdgeSafe: dep.invokeEdgeSafe }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: dep.apiError, error: vi.fn() } }));

beforeEach(() => {
  dep.invokeEdgeSafe.mockReset();
  dep.apiError.mockReset();
});

describe("churnPredictionService", () => {
  it("devolve o payload da edge function", async () => {
    const payload = {
      predictions: [{ userId: "u1", riskLevel: "high", riskScore: 80 }],
      summary: { totalAnalyzed: 10, highRiskCount: 1, mediumRiskCount: 0, overallHealthScore: 90 },
    };
    dep.invokeEdgeSafe.mockResolvedValue({ data: payload, error: null, requestId: "r1" });

    const r = await churnPredictionService.getPredictions();

    expect(r).toBe(payload);
    expect(dep.invokeEdgeSafe).toHaveBeenCalledWith("churn-prediction");
  });

  it("registra o requestId e relança a mensagem do erro", async () => {
    dep.invokeEdgeSafe.mockResolvedValue({ data: null, error: { message: "taxa excedida" }, requestId: "r9" });

    await expect(churnPredictionService.getPredictions()).rejects.toThrow("taxa excedida");
    expect(dep.apiError.mock.calls[0][0]).toContain("requestId=r9");
  });

  it("recusa resposta que não é objeto", async () => {
    dep.invokeEdgeSafe.mockResolvedValue({ data: null, error: null, requestId: "r1" });
    await expect(churnPredictionService.getPredictions()).rejects.toThrow("Resposta inválida");

    dep.invokeEdgeSafe.mockResolvedValue({ data: "texto", error: null, requestId: "r1" });
    await expect(churnPredictionService.getPredictions()).rejects.toThrow("Resposta inválida");
  });
});
