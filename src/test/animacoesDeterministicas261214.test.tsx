import { describe, it, expect, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MiniConfetti } from "@/components/effects/MiniConfetti";
import { AchievementContainer } from "@/components/AchievementSystem";

vi.mock("@/hooks/useHaptics", () => ({ useHaptics: () => ({ vibrate: vi.fn() }) }));
vi.mock("@/hooks/useSoundEffects", () => ({
  useSoundEffects: () => ({
    playAchievementSound: vi.fn(),
    playLegendaryCelebrationSound: vi.fn(),
    playLevelUpSound: vi.fn(),
  }),
}));

const estiloDasParticulas = (raiz: HTMLElement) =>
  Array.from(raiz.querySelectorAll<HTMLElement>('div[style*="width"]'))
    .map((el) => el.getAttribute("style"))
    .filter((s): s is string => !!s && s.includes("border-radius"));

describe("animacoes com valores determinísticos", () => {
  it("MiniConfetti mantém o estilo das partículas entre re-renders", async () => {
    const { container, rerender } = render(<MiniConfetti isActive type="level" />);

    await waitFor(() => expect(estiloDasParticulas(container).length).toBeGreaterThan(0));
    const antes = estiloDasParticulas(container);

    rerender(<MiniConfetti isActive type="level" />);
    const depois = estiloDasParticulas(container);

    expect(depois).toEqual(antes);
  });

  it("toast lendário mostra a celebração já no primeiro render", () => {
    const conquista = {
      id: "lendaria",
      title: "Mestre",
      description: "Conquista lendária",
      icon: "trophy" as const,
      xp: 500,
      rarity: "legendary" as const,
    };

    const { container } = render(
      <AchievementContainer
        achievements={[conquista]}
        onHide={() => {}}
        levelUp={null}
        onCloseLevelUp={() => {}}
      />,
    );

    expect(container.textContent).toContain("Mestre");
    // as 8 partículas do brilho lendário existem com posições estáveis
    expect(container.querySelectorAll("div.absolute.w-1.h-1.rounded-full").length).toBe(8);
  });
});
