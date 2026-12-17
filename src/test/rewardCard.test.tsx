import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RewardCard } from "@/components/shop/RewardCard";
import type { ShopReward } from "@/services/shopService";

/**
 * Etapa 7 do plano de UX: o motivo do bloqueio era um selo de 8px sobreposto
 * ao preco. Agora ele fica em fluxo, ligado ao botao por aria-describedby.
 */
vi.mock("@/hooks/useHaptics", () => ({ triggerHaptic: vi.fn() }));
vi.mock("@/hooks/useFeedback", () => ({ useSoundFeedback: () => ({ playSound: vi.fn() }) }));

const recompensa = {
  id: "r1",
  name: "Fone bluetooth",
  description: "Fone sem fio",
  price_coins: 1200,
  stock: 10,
  rarity: "common",
  category: "product",
  image_url: null,
} as unknown as ShopReward;

function montar(props: Partial<React.ComponentProps<typeof RewardCard>> = {}) {
  const { container } = render(
    <RewardCard reward={recompensa} userCoins={850} onPurchase={vi.fn()} purchasingRewardId={null} {...props} />,
  );
  // O texto do botao tem tracking largo e alguns utilitarios do projeto nao
  // estao ativos no jsdom; ler o <button> direto evita depender do nome acessivel calculado.
  return container.querySelector("button") as HTMLButtonElement;
}

describe("RewardCard", () => {
  it("sem saldo: mostra quanto falta, progresso e liga o motivo ao botao", () => {
    const botao = montar();
    expect(screen.getByText("Faltam 350 moedas")).toBeInTheDocument();
    expect(botao).toBeDisabled();
    expect(botao.textContent).toContain("Resgatar");
    expect(botao.getAttribute("aria-describedby")).toBe("motivo-r1");
    const barra = screen.getByRole("progressbar");
    expect(barra.getAttribute("aria-valuenow")).toBe("850");
    expect(barra.getAttribute("aria-valuemax")).toBe("1200");
  });

  it("saldo carregando: nao acusa saldo insuficiente", () => {
    const botao = montar({ coinsLoading: true });
    expect(screen.queryByText(/faltam/i)).toBeNull();
    expect(screen.getByText(/carregando seu saldo/i)).toBeInTheDocument();
    expect(botao).toBeDisabled();
    expect(botao.textContent).toContain("Verificando saldo");
  });

  it("sem estoque: explica o motivo em fluxo", () => {
    const botao = montar({ userCoins: 5000, reward: { ...recompensa, stock: 0 } });
    expect(screen.getByText(/sem estoque no momento/i)).toBeInTheDocument();
    expect(botao.textContent).toContain("Esgotado");
    expect(botao.getAttribute("aria-describedby")).toBe("motivo-r1");
  });

  it("com saldo e estoque: resgata, sem motivo e sem selo flutuante", () => {
    const botao = montar({ userCoins: 5000 });
    expect(screen.queryByText(/faltam/i)).toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(botao).toBeEnabled();
    expect(botao.textContent).toContain("Resgatar");
    expect(botao.getAttribute("aria-describedby")).toBeNull();
  });

  it("nenhum texto do card abaixo de 12px", () => {
    const { container } = render(
      <RewardCard reward={{ ...recompensa, stock: 2 }} userCoins={850} onPurchase={vi.fn()} purchasingRewardId={null} />,
    );
    const pequenos = [...container.querySelectorAll("[class*='text-[']")].filter((el) =>
      /text-\[(\d+)px\]/.test(el.className) && Number(/text-\[(\d+)px\]/.exec(el.className)![1]) < 12,
    );
    expect(pequenos.map((el) => el.className)).toEqual([]);
  });
});
