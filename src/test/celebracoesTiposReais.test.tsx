import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CelebrationManager } from "@/components/admin/CelebrationManager";

/**
 * Os tipos reais da tabela `celebrations` sao birthday | work_anniversary |
 * milestone | custom. Os mapas do gerenciador usavam anniversary/achievement/
 * promotion: celebracao de tempo de casa renderizava sem rotulo e os cartoes de
 * estatistica nunca contavam nada.
 */
vi.mock("@/hooks/useCelebrations", () => ({
  useCelebrations: () => ({
    upcomingCelebrations: [
      {
        id: "c1",
        user_id: "u1",
        celebration_type: "work_anniversary",
        title: "5 anos de casa",
        celebration_date: "2026-03-10",
        xp_reward: 500,
        coin_reward: 250,
        is_public: true,
        auto_generated: true,
      },
      {
        id: "c2",
        user_id: "u2",
        celebration_type: "birthday",
        title: "Aniversario da Ana",
        celebration_date: "2026-03-12",
        xp_reward: 50,
        coin_reward: 25,
        is_public: true,
        auto_generated: false,
      },
    ],
    isLoading: false,
    createCelebration: vi.fn(),
    isCreating: false,
  }),
}));

vi.mock("@/hooks/useFormTelemetry", () => ({
  useFormTelemetry: () => ({ trackStart: vi.fn(), trackSubmit: vi.fn() }),
}));

describe("gerenciador de celebracoes com os tipos reais", () => {
  it("rotula a celebracao de tempo de casa", () => {
    render(<CelebrationManager />);
    expect(screen.getByText("5 anos de casa")).toBeInTheDocument();
    expect(screen.getAllByText("Tempo de Casa").length).toBeGreaterThan(0);
  });

  it("conta as celebracoes nos cartoes de estatistica", () => {
    render(<CelebrationManager />);
    // "Tempo de Casa" aparece no cartao de estatistica com a contagem 1.
    const cartao = screen.getAllByText("Tempo de Casa")[0].closest("div");
    expect(cartao?.textContent).toContain("1");
  });
});
