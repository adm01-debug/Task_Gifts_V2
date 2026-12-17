import { beforeEach, describe, expect, it, vi } from "vitest";
import { weeklyChallengesService } from "@/services/weeklyChallengesService";

const h = vi.hoisted(() => {
  const state: any = {
    calls: [] as any[],
    rpcCalls: [] as any[],
    respostas: {} as Record<string, any>,
    tabela: { data: null, error: null } as any,
  };
  const builder = () => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(state.tabela).then(ok, err) };
    for (const op of ["select", "eq", "in", "or", "order", "limit"]) {
      b[op] = (...a: any[]) => {
        state.calls.push({ op, args: a });
        return b;
      };
    }
    return b;
  };
  return {
    state,
    from: () => builder(),
    rpc: (nome: string, args?: any) => {
      state.rpcCalls.push({ nome, args });
      return Promise.resolve(state.respostas[nome] ?? { data: null, error: null });
    },
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from, rpc: h.rpc } }));

beforeEach(() => {
  h.state.calls.length = 0;
  h.state.rpcCalls.length = 0;
  h.state.respostas = {};
  h.state.tabela = { data: null, error: null };
});

describe("weeklyChallengesService.startChallenge", () => {
  it("cria o duelo da semana no servidor e devolve o desafio", async () => {
    const challenge = { id: "w1", challenger_id: "u1", opponent_id: "u2", status: "active" };
    h.state.respostas.weekly_challenge_start = { data: { created: true, challenge }, error: null };

    const r = await weeklyChallengesService.startChallenge();

    expect(h.state.rpcCalls).toEqual([{ nome: "weekly_challenge_start", args: undefined }]);
    expect(r).toEqual({ created: true, challenge });
  });

  it("devolve created=false quando o duelo da semana já existia", async () => {
    h.state.respostas.weekly_challenge_start = {
      data: { created: false, challenge: { id: "w1" } },
      error: null,
    };

    await expect(weeklyChallengesService.startChallenge()).resolves.toMatchObject({ created: false });
  });

  it("erro do servidor propaga", async () => {
    h.state.respostas.weekly_challenge_start = { data: null, error: { message: "sem oponente disponivel nesta semana" } };

    await expect(weeklyChallengesService.startChallenge()).rejects.toEqual({
      message: "sem oponente disponivel nesta semana",
    });
  });
});

describe("weeklyChallengesService.settleChallenge", () => {
  it("apura o duelo no servidor pelo id do desafio", async () => {
    const resultado = {
      success: true,
      already: false,
      winner_id: "u2",
      challenger_xp_gained: 10,
      opponent_xp_gained: 40,
    };
    h.state.respostas.weekly_challenge_settle = { data: resultado, error: null };

    const r = await weeklyChallengesService.settleChallenge("w1");

    expect(h.state.rpcCalls).toEqual([
      { nome: "weekly_challenge_settle", args: { p_challenge_id: "w1" } },
    ]);
    expect(r).toEqual(resultado);
  });

  it("devolve already=true quando o duelo já foi apurado", async () => {
    h.state.respostas.weekly_challenge_settle = {
      data: { success: true, already: true, winner_id: null, challenger_xp_gained: 0, opponent_xp_gained: 0 },
      error: null,
    };

    await expect(weeklyChallengesService.settleChallenge("w1")).resolves.toMatchObject({ already: true });
  });

  it("erro do servidor propaga", async () => {
    h.state.respostas.weekly_challenge_settle = { data: null, error: { message: "semana ainda em andamento" } };

    await expect(weeklyChallengesService.settleChallenge("w1")).rejects.toEqual({
      message: "semana ainda em andamento",
    });
  });
});

describe("weeklyChallengesService.getPastChallenges", () => {
  it("lista só duelos encerrados, do mais recente para o mais antigo", async () => {
    h.state.tabela = { data: [{ id: "w0" }], error: null };

    const r = await weeklyChallengesService.getPastChallenges("u1", 5);

    expect(h.state.calls.find((c: any) => c.op === "or")!.args[0]).toBe("challenger_id.eq.u1,opponent_id.eq.u1");
    expect(h.state.calls.find((c: any) => c.op === "in")!.args).toEqual(["status", ["completed", "expired"]]);
    expect(h.state.calls.find((c: any) => c.op === "order")!.args).toEqual(["week_end", { ascending: false }]);
    expect(h.state.calls.find((c: any) => c.op === "limit")!.args).toEqual([5]);
    expect(r).toEqual([{ id: "w0" }]);
  });
});