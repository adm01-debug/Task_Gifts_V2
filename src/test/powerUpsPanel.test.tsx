import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PowerUpsPanel } from "@/components/shop/PowerUpsPanel";

const hooks = vi.hoisted(() => ({
  catalogo: vi.fn(),
  ativo: vi.fn(),
  mutar: vi.fn(),
}));

vi.mock("@/hooks/usePowerUps", () => ({
  usePowerUpCatalog: () => hooks.catalogo(),
  useActivePowerUp: () => hooks.ativo(),
  useActivatePowerUp: () => ({ mutate: hooks.mutar, isPending: false }),
}));

const ITEM = {
  id: "p1",
  slug: "turbo-tatico",
  name: "Turbo Tatico",
  description: "Garante +25% de XP por 1 hora.",
  icon: "Zap",
  multiplier: 1.25,
  duration_minutes: 60,
  cost_coins: 120,
  color: "primary",
  gradient: "from-primary to-accent",
  order_index: 1,
};

function semAtivo() {
  hooks.ativo.mockReturnValue({ data: null });
}

describe("PowerUpsPanel", () => {
  it("lista o catalogo real com preco e duracao", () => {
    semAtivo();
    hooks.catalogo.mockReturnValue({ data: [ITEM], isLoading: false, isError: false, refetch: vi.fn() });

    render(<PowerUpsPanel userCoins={500} />);

    expect(screen.getByText("Turbo Tatico")).toBeInTheDocument();
    expect(screen.getByText("120")).toBeInTheDocument();
    expect(screen.getByText("60M")).toBeInTheDocument();
  });

  it("ativa pela RPC quando o saldo cobre o preco", async () => {
    semAtivo();
    hooks.catalogo.mockReturnValue({ data: [ITEM], isLoading: false, isError: false, refetch: vi.fn() });

    render(<PowerUpsPanel userCoins={500} />);

    await userEvent.click(screen.getByRole("button", { name: /Turbo Tatico/i }));
    await userEvent.click(screen.getByRole("button", { name: /INITIATE_DEPLOY/i }));

    expect(hooks.mutar).toHaveBeenCalledWith("turbo-tatico");
  });

  it("nao deixa ativar sem saldo", async () => {
    semAtivo();
    hooks.catalogo.mockReturnValue({ data: [ITEM], isLoading: false, isError: false, refetch: vi.fn() });

    render(<PowerUpsPanel userCoins={50} />);

    const card = screen.getByRole("button", { name: /Turbo Tatico/i });
    expect(card).toBeDisabled();
    await userEvent.click(card);
    expect(screen.queryByRole("button", { name: /INITIATE_DEPLOY/i })).not.toBeInTheDocument();
    expect(hooks.mutar).not.toHaveBeenCalled();
  });

  it("mostra o banner do power-up vigente e bloqueia nova compra", () => {
    hooks.ativo.mockReturnValue({
      data: {
        slug: "turbo-tatico",
        name: "Turbo Tatico",
        description: "Garante +25% de XP por 1 hora.",
        icon: "Zap",
        color: "primary",
        gradient: "from-primary to-accent",
        multiplier: 1.25,
        duration_minutes: 60,
        expires_at: new Date().toISOString(),
        remaining_seconds: 1800,
      },
    });
    hooks.catalogo.mockReturnValue({ data: [ITEM], isLoading: false, isError: false, refetch: vi.fn() });

    render(<PowerUpsPanel userCoins={500} />);

    expect(screen.getByText(/Turbo Tatico Ativo!/i)).toBeInTheDocument();
    expect(screen.getByText(/30 min restantes/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Turbo Tatico/i })).toBeDisabled();
  });

  it("catalogo vazio mostra estado vazio em vez de card sem dados", () => {
    semAtivo();
    hooks.catalogo.mockReturnValue({ data: [], isLoading: false, isError: false, refetch: vi.fn() });

    render(<PowerUpsPanel userCoins={500} />);

    expect(screen.getByText(/Sem power-ups disponíveis/i)).toBeInTheDocument();
  });
});
