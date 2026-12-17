/**
 * Etapa 106: o botao de compartilhar da conquista existia sem onClick e sem
 * nome acessivel. Agora compartilha (Web Share) ou copia o link da conquista.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AchievementGrid } from "@/components/achievements/AchievementGrid";

const conquista = {
  id: "ach-1",
  key: "primeira_quest",
  name: "Primeira Quest",
  description: "Conclua sua primeira quest",
  icon: "award",
  category: "progresso",
  xp_reward: 50,
  coin_reward: 10,
  rarity: "rare",
  created_at: "2026-01-01T00:00:00Z",
};

describe("compartilhar conquista", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("copia a conquista quando nao existe share sheet", async () => {
    const escrever = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: escrever }, configurable: true });

    render(
      <MemoryRouter initialEntries={["/conquistas"]}>
        <AchievementGrid
          achievements={[conquista]}
          unlockedIds={new Set([conquista.id])}
          getUnlockDate={() => "2026-02-01T00:00:00Z"}
        />
      </MemoryRouter>,
    );

    const botao = screen.getByRole("button", { name: "Compartilhar a conquista Primeira Quest" });
    fireEvent.click(botao);

    await waitFor(() => expect(escrever).toHaveBeenCalledTimes(1));
    expect(escrever.mock.calls[0][0]).toContain("Primeira Quest");
    expect(escrever.mock.calls[0][0]).toContain("highlight=achievement:ach-1");
  });
});
