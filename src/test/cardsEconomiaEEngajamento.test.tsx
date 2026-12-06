import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { SinalDeEngajamento } from "@/components/stats/SinalDeEngajamento";
import { SaudeDaEconomia } from "@/components/admin/economia/SaudeDaEconomia";
import { predictEngagement } from "@/services/predictiveFeedbackService";
import { recommendBalancing } from "@/services/xpBalancingService";

const consulta = vi.hoisted(() => ({
  state: { data: undefined as unknown, isLoading: false, error: null as unknown },
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => consulta.state,
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));

describe("SinalDeEngajamento", () => {
  it("mostra pontuacao, tendencia e sugestoes do motor puro", () => {
    const feedback = predictEngagement({
      streak: 0,
      daysInactive: 12,
      recentXpGain: 0,
      punctualityRate: 0,
      questsCompleted7d: 0,
    });
    render(<SinalDeEngajamento feedback={feedback} />);
    expect(screen.getByText(/Sinal de engajamento/)).toBeInTheDocument();
    expect(screen.getByText(feedback.headline)).toBeInTheDocument();
    expect(screen.getByText(/confianca/i)).toBeInTheDocument();
  });

  it("nao renderiza lista vazia quando nao ha sugestao", () => {
    render(
      <SinalDeEngajamento
        feedback={{
          score: 70,
          trend: "rising",
          headline: "Voce esta em alta",
          suggestions: [],
          confidence: 0.8,
        }}
      />,
    );
    expect(screen.getByText("Em alta")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});

describe("SaudeDaEconomia", () => {
  const comAmostras = (data: unknown, extra: Partial<typeof consulta.state> = {}) => {
    Object.assign(consulta.state, { data, isLoading: false, error: null, ...extra });
  };

  it("mostra os indicadores calculados pelo motor de balanceamento", () => {
    comAmostras([
      { id: "u1", xp: 0, level: 1, created_at: new Date().toISOString() },
      { id: "u2", xp: 10000, level: 20, created_at: new Date().toISOString() },
    ]);
    render(<SaudeDaEconomia />);
    const esperado = recommendBalancing([
      { userId: "u1", xp: 0, level: 1, daysActive: 1 },
      { userId: "u2", xp: 10000, level: 20, daysActive: 1 },
    ]);
    expect(screen.getByText("Gini")).toBeInTheDocument();
    expect(screen.getByText(esperado.gini.toFixed(2))).toBeInTheDocument();
    expect(screen.getByText(/Somente leitura/)).toBeInTheDocument();
  });

  it("explica a falha em vez de mostrar numeros zerados", () => {
    comAmostras(undefined, { error: new Error("RLS") });
    render(<SaudeDaEconomia />);
    expect(screen.getByText(/Não foi possível carregar/)).toBeInTheDocument();
  });

  it("avisa quando a base esta vazia", () => {
    comAmostras([]);
    render(<SaudeDaEconomia />);
    expect(screen.getByText(/Base analisada: 0 colaboradores/)).toBeInTheDocument();
    expect(screen.getByText("Estagnada")).toBeInTheDocument();
  });
});
