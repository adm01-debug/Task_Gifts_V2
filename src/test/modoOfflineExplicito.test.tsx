import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { RewardCard } from "@/components/shop/RewardCard";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import type { ShopReward } from "@/services/shopService";

const premio: ShopReward = {
  id: "00000000-0000-0000-0000-0000000000aa",
  name: "Mochila",
  description: "Mochila executiva",
  category: "product",
  price_coins: 100,
  stock: 5,
  image_url: null,
  rarity: "common",
  is_active: true,
  created_at: "2026-11-25T00:00:00Z",
  updated_at: "2026-11-25T00:00:00Z",
};

function definirConexao(online: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: online });
  act(() => {
    window.dispatchEvent(new Event(online ? "online" : "offline"));
  });
}

beforeEach(() => {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
});

afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
});

describe("modo offline explicito", () => {
  it("desabilita o resgate e diz que e por falta de conexao", () => {
    render(
      <RewardCard reward={premio} userCoins={500} onPurchase={() => {}} purchasingRewardId={null} />,
    );

    expect(screen.getByRole("button", { name: /resgatar/i })).toBeEnabled();

    definirConexao(false);

    expect(screen.getByRole("button", { name: /sem conex/i })).toBeDisabled();
    expect(screen.getByText(/resgate indispon/i)).toBeInTheDocument();
  });

  it("a faixa offline diz o que fica bloqueado, nao promete envio depois", () => {
    render(<OfflineIndicator />);

    definirConexao(false);

    expect(screen.getByText(/resgates, kudos e check-in/i)).toBeInTheDocument();
  });
});
