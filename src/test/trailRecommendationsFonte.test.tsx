import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const resposta = vi.hoisted(() => ({ atual: null as unknown }));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/requestId", () => ({
  invokeEdgeSafe: () => Promise.resolve({ data: resposta.atual, error: null, requestId: "r1" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn() } }));

import { TrailRecommendations } from "@/components/TrailRecommendations";

const base = {
  analysis: { strengths: ["Foco"], gaps: ["Delegação"], nextSteps: "Pratique delegação." },
  recommendations: [{ trailId: "t1", title: "Trilha A", reason: "porque sim", priority: "alta", skillGap: "Delegação" }],
};

beforeEach(() => vi.clearAllMocks());

describe("fonte das recomendações de trilha", () => {
  it("avisa o usuário quando a resposta veio da heurística", async () => {
    resposta.atual = { ...base, source: "heuristica" };
    render(<TrailRecommendations />, { wrapper: MemoryRouter });

    fireEvent.click(screen.getByRole("button", { name: /Gerar recomendações/i }));

    expect(await screen.findByText(/regras de competência do seu perfil/i)).toBeInTheDocument();
    expect(screen.getByText("por regras")).toBeInTheDocument();
  });

  it("não avisa quando a resposta veio da IA", async () => {
    resposta.atual = { ...base, source: "ia" };
    render(<TrailRecommendations />, { wrapper: MemoryRouter });

    fireEvent.click(screen.getByRole("button", { name: /Gerar recomendações/i }));

    expect(await screen.findByText("Trilha A")).toBeInTheDocument();
    expect(screen.queryByText(/regras de competência do seu perfil/i)).not.toBeInTheDocument();
  });
});
