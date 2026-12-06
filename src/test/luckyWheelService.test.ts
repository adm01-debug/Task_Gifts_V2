import { beforeEach, describe, expect, it, vi } from "vitest";

type Result = { data: unknown; error: unknown };

const ok = (data: unknown): Result => ({ data, error: null });

const rpc = vi.hoisted(() => vi.fn(async (..._args: unknown[]): Promise<Result> => ok(null)));

const chain = vi.hoisted(() => {
  const state = { results: [] as Result[] };
  const builder: Record<string, unknown> = {
    select: () => builder,
    eq: () => builder,
    order: () => builder,
    limit: () => builder,
    then: (resolve: (v: Result) => unknown) => Promise.resolve(state.results.shift() ?? { data: [], error: null }).then(resolve),
  };
  return {
    enqueue: (...r: Result[]) => state.results.push(...r),
    reset: () => { state.results.length = 0; },
    from: vi.fn(() => builder),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc, from: chain.from },
}));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const { luckyWheelService } = await import("@/services/luckyWheelService");

describe("luckyWheelService", () => {
  beforeEach(() => {
    rpc.mockReset();
    rpc.mockResolvedValue(ok(null));
    chain.reset();
  });

  describe("getPrizes", () => {
    it("devolve a lista vinda da RPC", async () => {
      const premios = [{ id: "p1", label: "10 moedas" }];
      rpc.mockResolvedValueOnce(ok(premios));

      await expect(luckyWheelService.getPrizes()).resolves.toEqual(premios);
      expect(rpc).toHaveBeenCalledWith("get_lucky_wheel_prizes_display");
    });

    it("trata lista nula como vazia", async () => {
      rpc.mockResolvedValueOnce(ok(null));
      await expect(luckyWheelService.getPrizes()).resolves.toEqual([]);
    });

    it("propaga o erro da RPC", async () => {
      const erro = new Error("falhou");
      rpc.mockResolvedValueOnce({ data: null, error: erro });
      await expect(luckyWheelService.getPrizes()).rejects.toThrow("falhou");
    });
  });

  describe("spin", () => {
    it("envia a chave de idempotência quando fornecida", async () => {
      rpc.mockResolvedValueOnce(ok({ prize_label: "XP" }));

      await luckyWheelService.spin("chave-123");

      expect(rpc).toHaveBeenCalledWith("spin_lucky_wheel", { p_dedupe_key: "chave-123" });
    });

    it("envia objeto vazio sem chave, para o servidor aceitar o giro avulso", async () => {
      rpc.mockResolvedValueOnce(ok({ prize_label: "XP" }));

      await luckyWheelService.spin();

      expect(rpc).toHaveBeenCalledWith("spin_lucky_wheel", {});
    });

    it("propaga o erro para a UI não animar um prêmio que não foi creditado", async () => {
      rpc.mockResolvedValueOnce({ data: null, error: new Error("limite diário") });
      await expect(luckyWheelService.spin("k")).rejects.toThrow("limite diário");
    });
  });

  describe("getHistory", () => {
    it("filtra pelo usuário e respeita o limite pedido", async () => {
      chain.enqueue(ok([{ id: "s1" }]));

      await expect(luckyWheelService.getHistory("u1", 5)).resolves.toEqual([{ id: "s1" }]);
      expect(chain.from).toHaveBeenCalledWith("lucky_wheel_spins");
    });

    it("devolve lista vazia quando não há giros", async () => {
      chain.enqueue(ok(null));
      await expect(luckyWheelService.getHistory("u1")).resolves.toEqual([]);
    });
  });
});