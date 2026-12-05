import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  CreateMarketDialog,
  dadosDoMercadoCopiado,
} from "@/components/prediction/CreateMarketDialog";
import { dadosDaCopia } from "@/components/shop-admin/RewardFormDialog";
import type { PredictionMarketRow } from "@/services/predictionMarketService";
import type { ShopReward } from "@/services/shopService";

const criarMercado = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/usePredictionMarkets", () => ({
  useCreatePredictionMarket: () => ({ mutateAsync: criarMercado, isPending: false }),
}));

const mercado = {
  id: "m1",
  title: "Vamos bater a meta?",
  description: "Critério: fechamento do mês",
  status: "draft",
  min_stake: 20,
  max_stake_per_user: 300,
  rake_bps: 1000,
  locks_at: "2026-12-10T12:00:00.000Z",
  resolves_at: null,
  winning_option_id: null,
  total_pool: 500,
  rake_collected: 0,
  settled_at: null,
  created_at: "2026-12-01T12:00:00.000Z",
  options: [
    { id: "o1", market_id: "m1", label: "Com certeza", sort_order: 0, pool: 100 },
    { id: "o2", market_id: "m1", label: "Nem tanto", sort_order: 1, pool: 400 },
  ],
} as PredictionMarketRow;

describe("Salvar e criar outro / Duplicar (etapa 151)", () => {
  beforeEach(() => criarMercado.mockReset());

  it("mercado copiado ganha (cópia), mantém regras e não carrega id", () => {
    const copia = dadosDoMercadoCopiado(mercado);
    expect(copia.title).toBe("Vamos bater a meta? (cópia)");
    expect(copia.options).toEqual(["Com certeza", "Nem tanto"]);
    expect(copia.minStake).toBe("20");
    expect(copia.maxStake).toBe("300");
    expect(copia.rakePct).toBe("10");
    expect(copia).not.toHaveProperty("id");
  });

  it("Salvar e criar outro grava, limpa só a pergunta e mantém o diálogo aberto", async () => {
    criarMercado.mockResolvedValue({ ok: true });
    const onOpenChange = vi.fn();
    render(<CreateMarketDialog open onOpenChange={onOpenChange} />);

    // O mercado nasce com a pergunta vazia: preenche antes de salvar.
    fireEvent.change(screen.getByLabelText("Pergunta"), {
      target: { value: "Primeiro mercado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar e criar outro" }));

    await waitFor(() => expect(criarMercado).toHaveBeenCalledTimes(1));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    await waitFor(() =>
      expect(screen.getByLabelText("Pergunta")).toHaveValue(""),
    );
  });

  it("recompensa copiada herda categoria/preço e zera o estoque", () => {
    const recompensa = {
      id: "r1",
      name: "Caneca",
      description: "Cerâmica",
      category: "product",
      price_coins: 250,
      stock: 3,
      rarity: "rare",
      is_active: true,
      image_url: "https://exemplo/caneca.png",
    } as unknown as ShopReward;

    const copia = dadosDaCopia(recompensa);
    expect(copia.name).toBe("Caneca (cópia)");
    expect(copia.category).toBe("product");
    expect(copia.price_coins).toBe(250);
    expect(copia.rarity).toBe("rare");
    expect(copia.stock).toBeNull();
  });
});
