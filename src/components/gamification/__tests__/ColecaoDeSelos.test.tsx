import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ColecaoDeSelos } from "@/components/gamification/ColecaoDeSelos";

const useGamificationAppearance = vi.fn();
const useMyTitles = vi.fn();

vi.mock("@/hooks/useGamificationAppearance", () => ({
  useGamificationAppearance: () => useGamificationAppearance(),
  useMyTitles: () => useMyTitles(),
}));

const selo = {
  id: "11111111-1111-1111-1111-111111111111",
  theme_id: null,
  name: "Mao na massa",
  description: "Concluiu a primeira entrega de ponta a ponta.",
  icon: "🚀",
  color: "#f59e0b",
  rarity: "rare",
  category: "entrega",
  unlock_condition: null,
  xp_reward: 200,
  coin_reward: 100,
  is_active: true,
  order_index: 30,
  created_at: "2026-12-01T00:00:00Z",
};

const tituloConquistado = {
  id: "22222222-2222-2222-2222-222222222222",
  theme_id: null,
  name: "Explorador",
  prefix: null,
  description: "Chegou ao nivel 5.",
  icon: "🧭",
  color: "#38bdf8",
  unlock_type: "level",
  unlock_requirement: { level: 5 },
  is_active: true,
  is_limited: false,
  max_holders: null,
  order_index: 10,
  created_at: "2026-12-01T00:00:00Z",
};

const tituloBloqueado = {
  ...tituloConquistado,
  id: "33333333-3333-3333-3333-333333333333",
  name: "Veterano",
  icon: "⚔️",
  unlock_requirement: { level: 10 },
  order_index: 20,
};

const base = { temas: [], pessoas: [], concedidos: [], carregando: false, erro: null, carregandoConcedidos: false };

function catalogo(selos: unknown[], titulos: unknown[]) {
  useGamificationAppearance.mockReturnValue({ ...base, selos, titulos });
}

beforeEach(() => {
  useGamificationAppearance.mockReset();
  useMyTitles.mockReset();
  useMyTitles.mockReturnValue({ data: [], isLoading: false, error: null });
});

describe("ColecaoDeSelos", () => {
  it("mostra esqueleto de carregamento enquanto o catalogo nao chega", () => {
    useGamificationAppearance.mockReturnValue({ ...base, carregando: true });

    const { container } = render(<ColecaoDeSelos />);

    expect(container.querySelector('[data-slot="skeleton"], .animate-pulse')).not.toBeNull();
  });

  it("mostra o erro quando o catalogo falha", () => {
    useGamificationAppearance.mockReturnValue({ ...base, erro: new Error("sem conexao") });

    render(<ColecaoDeSelos />);

    expect(screen.getByText(/nao foi possivel carregar/i)).toBeInTheDocument();
  });

  it("nao ocupa espaco quando nao ha selo nem titulo cadastrado", () => {
    catalogo([], []);

    const { container } = render(<ColecaoDeSelos />);

    expect(container).toBeEmptyDOMElement();
  });

  it("lista os selos com o XP e as moedas que valem", () => {
    catalogo([selo], []);

    render(<ColecaoDeSelos />);

    expect(screen.getByText("Mao na massa")).toBeInTheDocument();
    expect(screen.getByText(/\+200 XP/)).toBeInTheDocument();
    expect(screen.getByText(/\+100 moedas/i)).toBeInTheDocument();
  });

  it("marca como conquistado somente o titulo que a pessoa ja tem", async () => {
    catalogo([], [tituloConquistado, tituloBloqueado]);
    useMyTitles.mockReturnValue({
      data: [{ id: "44444444-4444-4444-4444-444444444444", user_id: "u1", title_id: tituloConquistado.id }],
      isLoading: false,
      error: null,
    });

    const user = userEvent.setup();
    render(<ColecaoDeSelos />);
    await user.click(screen.getByRole("tab", { name: /titulos/i }));

    expect(screen.getByText("Explorador")).toBeInTheDocument();
    expect(screen.getByText("Veterano")).toBeInTheDocument();
    expect(screen.getAllByText("Conquistado")).toHaveLength(1);
    expect(screen.getByText("A conquistar")).toBeInTheDocument();
  });
});
