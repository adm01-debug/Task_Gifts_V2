import { renderHook, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { useCreateQuest } from "@/hooks/useQuests";

/**
 * Etapa 164: criar quest e gravar as etapas sao duas chamadas. Se a segunda
 * falhar, a nova tentativa precisa reaproveitar a quest ja criada - hoje ela
 * publica outra quest igual e deixa a primeira sem etapas.
 */

const criar = vi.fn();
const criarEtapas = vi.fn();
const apagarEtapas = vi.fn();
const apagarQuest = vi.fn();

vi.mock("@/services/questsService", () => ({
  questsService: {
    create: (...args: unknown[]) => criar(...args),
    createSteps: (...args: unknown[]) => criarEtapas(...args),
    deleteSteps: (...args: unknown[]) => apagarEtapas(...args),
    delete: (...args: unknown[]) => apagarQuest(...args),
  },
}));

function envolver({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const quest = {
  title: "Onboarding",
  description: "Trilha",
  created_by: "gestor-1",
  status: "draft" as const,
};
const etapas = [{ title: "Passo 1", description: "d1", xp_reward: 10 }];

beforeEach(() => {
  vi.clearAllMocks();
  criar.mockResolvedValue({ id: "quest-1", created_by: "gestor-1", title: "Onboarding" });
  apagarEtapas.mockResolvedValue(undefined);
  apagarQuest.mockResolvedValue(undefined);
});

describe("criar quest com etapas (etapa 164)", () => {
  it("nova tentativa depois de falha nas etapas nao cria outra quest", async () => {
    criarEtapas.mockRejectedValueOnce(new Error("rede caiu")).mockResolvedValueOnce([]);
    const { result } = renderHook(() => useCreateQuest(), { wrapper: envolver });

    await act(async () => {
      await expect(result.current.mutateAsync({ quest, steps: etapas })).rejects.toThrow("rede caiu");
    });
    expect(criar).toHaveBeenCalledTimes(1);
    expect(apagarQuest).toHaveBeenCalledWith("quest-1");

    criar.mockResolvedValue({ id: "quest-2", created_by: "gestor-1", title: "Onboarding" });
    await act(async () => {
      const criada = await result.current.mutateAsync({ quest, steps: etapas });
      expect(criada.id).toBe("quest-2");
    });
    // A limpeza deu certo, entao a proxima tentativa comeca uma quest nova.
    expect(criar).toHaveBeenCalledTimes(2);
    expect(criarEtapas).toHaveBeenCalledTimes(2);
  });

  it("quando a quest nao pode ser desfeita, a nova tentativa reaproveita o id criado", async () => {
    criarEtapas.mockRejectedValueOnce(new Error("rede caiu")).mockResolvedValueOnce([]);
    apagarQuest.mockRejectedValueOnce(new Error("sem permissao"));
    const { result } = renderHook(() => useCreateQuest(), { wrapper: envolver });

    await act(async () => {
      await expect(result.current.mutateAsync({ quest, steps: etapas })).rejects.toThrow("rede caiu");
    });

    await act(async () => {
      const criada = await result.current.mutateAsync({ quest, steps: etapas });
      expect(criada.id).toBe("quest-1");
    });
    expect(criar).toHaveBeenCalledTimes(1);
    expect(criarEtapas).toHaveBeenCalledTimes(2);
  });

  it("sucesso grava as etapas na ordem certa", async () => {
    criarEtapas.mockResolvedValue([{ id: "e1" }]);
    const { result } = renderHook(() => useCreateQuest(), { wrapper: envolver });

    await act(async () => {
      await result.current.mutateAsync({ quest, steps: [{ ...etapas[0] }, { ...etapas[0], title: "Passo 2" }] });
    });
    const enviadas = criarEtapas.mock.calls[0][0] as { quest_id: string; order_index: number }[];
    expect(enviadas.map((e) => [e.quest_id, e.order_index])).toEqual([["quest-1", 0], ["quest-1", 1]]);
  });
});
