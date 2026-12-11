import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CelebrationManager } from "@/components/admin/CelebrationManager";

/**
 * Regressao: handleSubmit coletava xp_reward/coin_reward no formulario mas nao
 * os enviava para createCelebration (e CelebrationInsert nem declarava esses
 * campos), entao a recompensa digitada pelo admin era descartada e a celebracao
 * sempre nascia com o default do banco (50/25).
 */
const createCelebration = vi.fn();

vi.mock("@/hooks/useCelebrations", () => ({
  useCelebrations: () => ({
    upcomingCelebrations: [],
    isLoading: false,
    createCelebration,
    isCreating: false,
  }),
}));

describe("CelebrationManager - envia a recompensa digitada", () => {
  it("inclui xp_reward e coin_reward customizados no payload de criacao", () => {
    render(<CelebrationManager />);

    fireEvent.click(screen.getByRole("button", { name: /nova celebração/i }));

    fireEvent.change(screen.getByLabelText(/título/i), { target: { value: "Aniversário da Ana" } });
    fireEvent.change(screen.getByLabelText(/data/i), { target: { value: "2026-12-20" } });
    fireEvent.change(screen.getByLabelText(/recompensa xp/i), { target: { value: "300" } });
    fireEvent.change(screen.getByLabelText(/recompensa coins/i), { target: { value: "150" } });

    fireEvent.click(screen.getByRole("button", { name: /criar/i }));

    expect(createCelebration).toHaveBeenCalledWith(
      expect.objectContaining({ xp_reward: 300, coin_reward: 150 }),
      expect.anything()
    );
  });
});
