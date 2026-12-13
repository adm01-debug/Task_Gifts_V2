import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O resgate de recompensa de missão conferia "claimed" e "completed_at" no
 * cliente e depois gravava claimed = true sem condição: dois cliques passavam
 * os dois pelo if. Agora é um UPDATE condicional no banco, com fallback para o
 * caminho antigo enquanto a migration não estiver aplicada.
 */
const chamadas: string[] = [];
const estado = vi.hoisted(() => ({ rpc: null as null | ((nome: string) => Promise<{ data: unknown; error: unknown }>) }));
const perfis = vi.hoisted(() => ({ addXp: vi.fn().mockResolvedValue(undefined), addCoins: vi.fn().mockResolvedValue(undefined) }));

vi.mock("@/integrations/supabase/client", () => {
  const tabela = () => {
    const api = {
      select: () => api,
      eq: () => api,
      update: (v: unknown) => { chamadas.push(`update:${JSON.stringify(v)}`); return api; },
      maybeSingle: async () => ({
        data: { id: "pr1", claimed: false, completed_at: "2026-12-01T10:00:00Z", mission: { xp_reward: 100, coin_reward: 50, metric_key: "vendas" } },
        error: null,
      }),
    };
    return api;
  };
  return {
    supabase: {
      from: () => tabela(),
      rpc: (nome: string) => { chamadas.push(`rpc:${nome}`); return estado.rpc!(nome); },
    },
  };
});
vi.mock("@/services/profilesService", () => ({ profilesService: perfis }));

const { missionsService } = await import("@/services/missionsService");

describe("resgate de recompensa de missão", () => {
  beforeEach(() => { chamadas.length = 0; perfis.addXp.mockClear(); perfis.addCoins.mockClear(); });

  it("usa a RPC quando existe e não faz UPDATE pelo cliente", async () => {
    estado.rpc = async () => ({ data: [{ progress_id: "pr1", mission_id: "m1", xp_reward: 100, coin_reward: 50 }], error: null });

    const r = await missionsService.claimReward("u1", "pr1");

    expect(r).toEqual({ xp: 100, coins: 50 });
    expect(chamadas).toContain("rpc:claim_mission_reward");
    expect(chamadas.some((c) => c.startsWith("update:"))).toBe(false);
    expect(perfis.addXp).toHaveBeenCalledWith("u1", 100, "mission_claim", { kind: "mission", sourceId: "pr1" });
  });

  it("credita na mesma chamada quando a RPC já devolve o que foi creditado", async () => {
    estado.rpc = async () => ({
      data: [{ progress_id: "pr1", mission_id: "m1", xp_reward: 100, coin_reward: 50, xp_credited: 100, coins_credited: 50 }],
      error: null,
    });

    const r = await missionsService.claimReward("u1", "pr1");

    expect(r).toEqual({ xp: 100, coins: 50 });
    expect(perfis.addXp).not.toHaveBeenCalled();
    expect(perfis.addCoins).not.toHaveBeenCalled();
  });

  it("recusa o segundo resgate com mensagem clara, sem cair no caminho antigo", async () => {
    estado.rpc = async () => ({ data: null, error: { code: "P0001", message: "missao nao concluida ou recompensa ja resgatada" } });

    await expect(missionsService.claimReward("u1", "pr1")).rejects.toThrow(/já foi resgatada|não está concluída/);
    expect(chamadas.some((c) => c.startsWith("update:"))).toBe(false);
    expect(perfis.addXp).not.toHaveBeenCalled();
  });

  it("cai no caminho antigo enquanto a função não existe no banco", async () => {
    estado.rpc = async () => ({ data: null, error: { code: "42883", message: "function public.claim_mission_reward(uuid) does not exist" } });

    const r = await missionsService.claimReward("u1", "pr1");

    expect(r).toEqual({ xp: 100, coins: 50 });
    expect(chamadas).toContain('update:{"claimed":true}');
  });
});
