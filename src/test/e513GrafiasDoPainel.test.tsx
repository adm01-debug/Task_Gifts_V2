import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { StatsGrid } from "@/components/StatsGrid";
import { cartaoMostraMoedas, grafiasDoNumero } from "../../tests/e2e/_apoio/grafias";

const estado = vi.hoisted(() => ({
  carregando: false,
  perfil: { xp: 0, coins: 0, streak: 0, quests_completed: 0, level: 1 },
}));

vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ isManager: false }) }));
vi.mock("@/hooks/useProfiles", () => ({
  useCurrentProfile: () => ({ data: estado.carregando ? undefined : estado.perfil, isLoading: estado.carregando }),
}));
vi.mock("@/hooks/useUserRank", () => ({ useUserRank: () => ({ data: undefined, isLoading: false }) }));
vi.mock("@/hooks/useSoundEffects", () => ({ useSoundEffects: () => ({ playXPSound: vi.fn() }) }));

function cartoes() {
  const { container } = render(
    <MemoryRouter>
      <StatsGrid />
    </MemoryRouter>,
  );
  return Array.from(container.querySelectorAll('[data-tour="stats-grid"] > *')).map((c) =>
    (c.textContent || "").replace(/\s+/g, " ").trim(),
  );
}

describe("E513: conta zerada no painel", () => {
  it("o cartao carregado mostra o zero e passa na conferencia", () => {
    estado.carregando = false;
    const [xp, sequencia, , missoes] = cartoes();
    for (const texto of [xp, sequencia, missoes]) expect(texto).toMatch(grafiasDoNumero(0));
    expect(cartaoMostraMoedas(missoes, 0)).toBe(true);
  });

  it("o cartao ainda carregando nao passa como zero", () => {
    estado.carregando = true;
    const [xp, sequencia, , missoes] = cartoes();
    for (const texto of [xp, sequencia, missoes]) expect(texto).not.toMatch(grafiasDoNumero(0));
  });

  it("saldo diferente de zero nao se confunde com zero", () => {
    expect("XP10").not.toMatch(grafiasDoNumero(0));
    expect(cartaoMostraMoedas("10 \u{1FA99}Missoes0", 0)).toBe(false);
  });
});
