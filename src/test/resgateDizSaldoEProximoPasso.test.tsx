import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

const { sucesso, navegar } = vi.hoisted(() => ({ sucesso: vi.fn(), navegar: vi.fn() }));

vi.mock("sonner", () => ({ toast: { success: (...a: unknown[]) => sucesso(...a), info: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/services/profilesService", () => ({}));
vi.mock("@/services/shopService", () => ({
  shopService: {
    purchaseReward: () =>
      Promise.resolve({
        purchase: {
          id: "p1",
          status: "pending",
          total_coins: 450,
          reward: { name: "Caneca" },
        },
        alreadyProcessed: false,
      }),
  },
}));

import { profileKeys } from "@/hooks/useProfiles";
import { usePurchaseReward } from "@/hooks/useShop";

function montar(saldo: number) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  client.setQueryData(profileKeys.detail("u1"), { id: "u1", coins: saldo });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => usePurchaseReward({ onVerResgates: navegar }), { wrapper });
}

describe("aviso de resgate", () => {
  it("tem nome do item, saldo novo e atalho para os resgates", async () => {
    const { result } = montar(1690);
    await result.current.mutateAsync({ rewardId: "r1" });

    await waitFor(() => expect(sucesso).toHaveBeenCalledTimes(1));
    const [titulo, opcoes] = sucesso.mock.calls[0];
    expect(titulo).toBe("Caneca resgatado");
    expect(opcoes.description).toContain("Saldo: 1.240 moedas");
    expect(opcoes.description).toContain("Aguardando aprovação do gestor");
    expect(opcoes.duration).toBe(8000);

    opcoes.action.onClick();
    expect(navegar).toHaveBeenCalledTimes(1);
  });
});
