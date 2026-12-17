import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { RewardFormDialog } from "@/components/shop-admin/RewardFormDialog";
import type { ShopReward } from "@/services/shopService";

// O dialogo e montado uma unica vez em `RewardsManager` (sem `key`): sem
// resincronizar no `open`, "Editar" abria vazio e salvar sobrescrevia.
vi.mock("@/hooks/useFormTelemetry", () => ({
  useFormTelemetry: () => ({ iniciar: vi.fn(), enviado: vi.fn(), falhou: vi.fn() }),
}));

const recompensa = {
  id: "r1",
  name: "Caneca Promo",
  description: "Ceramica",
  category: "product",
  price_coins: 250,
  stock: 3,
  rarity: "rare",
  is_active: true,
  image_url: "https://exemplo/caneca.png",
} as unknown as ShopReward;

const props = { onOpenChange: vi.fn(), onSave: vi.fn(), isSaving: false };

describe("RewardFormDialog — editar recompensa existente", () => {
  it("carrega os dados da recompensa ao abrir para edicao", () => {
    const { rerender } = render(
      <RewardFormDialog {...props} open={false} editingReward={null} />,
    );

    rerender(<RewardFormDialog {...props} open editingReward={recompensa} />);

    expect(screen.getByLabelText("Nome")).toHaveValue("Caneca Promo");
    expect(screen.getByLabelText("Preço (moedas)")).toHaveValue(250);
    expect(screen.getByLabelText("Estoque (vazio = ilimitado)")).toHaveValue(3);
  });

  it("duplicar abre com o nome de copia e estoque zerado", () => {
    const { rerender } = render(
      <RewardFormDialog {...props} open={false} editingReward={null} />,
    );

    rerender(
      <RewardFormDialog {...props} open editingReward={recompensa} duplicando />,
    );

    expect(screen.getByLabelText("Nome")).toHaveValue("Caneca Promo (cópia)");
    expect(screen.getByLabelText("Estoque (vazio = ilimitado)")).toHaveValue(null);
  });

  it("abrir uma nova recompensa depois de editar volta ao formulario vazio", () => {
    const { rerender } = render(
      <RewardFormDialog {...props} open={false} editingReward={null} />,
    );
    rerender(<RewardFormDialog {...props} open editingReward={recompensa} />);
    rerender(<RewardFormDialog {...props} open={false} editingReward={recompensa} />);
    rerender(<RewardFormDialog {...props} open editingReward={null} />);

    expect(screen.getByLabelText("Nome")).toHaveValue("");
  });
});
