import { beforeEach, describe, expect, it, vi } from "vitest";
import { tournamentService } from "@/services/tournamentService";

const h = vi.hoisted(() => {
  const state: any = { rpcResp: { data: null, error: null }, rpcCalls: [] as any[], logs: [] as any[] };
  return {
    state,
    rpc: (nome: string, args?: any) => { state.rpcCalls.push({ nome, args }); return Promise.resolve(state.rpcResp); },
    log: (...a: any[]) => state.logs.push(a),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: h.rpc } }));
vi.mock("@/services/loggingService", () => ({
  logger: { error: (...a: any[]) => h.log(...a), apiError: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

beforeEach(() => {
  h.state.rpcCalls.length = 0;
  h.state.logs.length = 0;
  h.state.rpcResp = { data: null, error: null };
});

describe("tournamentService — listagem", () => {
  it("devolve os torneios", async () => {
    h.state.rpcResp = { data: [{ id: "t1", title: "Copa" }], error: null };

    const r = await tournamentService.list();

    expect(r).toHaveLength(1);
    expect(h.state.rpcCalls[0].nome).toBe("list_tournaments");
  });

  it("sem dado devolve []", async () => {
    await expect(tournamentService.list()).resolves.toEqual([]);
  });

  it("erro propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: new Error("offline") };

    await expect(tournamentService.list()).rejects.toThrow("offline");
    expect(h.state.logs[0][1]).toBe("tournamentService.list");
  });
});

describe("tournamentService — chaveamento", () => {
  it("envia o torneio pedido", async () => {
    h.state.rpcResp = {
      data: { success: true, tournament: { id: "t1" }, participants: [], matches: [] },
      error: null,
    };

    const r = await tournamentService.bracket("t1");

    expect(h.state.rpcCalls[0]).toEqual({ nome: "get_tournament_bracket", args: { p_tournament_id: "t1" } });
    expect(r.success).toBe(true);
  });

  it("sem corpo devolve falha segura", async () => {
    await expect(tournamentService.bracket("t1")).resolves.toEqual({ success: false });
  });

  it("erro propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: new Error("torneio inexistente") };

    await expect(tournamentService.bracket("t1")).rejects.toThrow("torneio inexistente");
    expect(h.state.logs[0][1]).toBe("tournamentService.bracket");
  });
});

describe("tournamentService — inscrição e início", () => {
  it("entra no torneio", async () => {
    h.state.rpcResp = { data: { success: true, already_joined: false, participants: 8 }, error: null };

    const r = await tournamentService.join("t1");

    expect(h.state.rpcCalls[0]).toEqual({ nome: "join_tournament", args: { p_tournament_id: "t1" } });
    expect(r.participants).toBe(8);
  });

  it("devolve a recusa do servidor", async () => {
    h.state.rpcResp = { data: { success: false, reason: "registration_closed" }, error: null };

    const r = await tournamentService.join("t1");

    expect(r.reason).toBe("registration_closed");
  });

  it("sem corpo devolve falha segura", async () => {
    await expect(tournamentService.join("t1")).resolves.toEqual({ success: false });
  });

  it("erro ao entrar propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: new Error("cheio") };

    await expect(tournamentService.join("t1")).rejects.toThrow("cheio");
    expect(h.state.logs[0][1]).toBe("tournamentService.join");
  });

  it("inicia o torneio e devolve o tamanho do chaveamento", async () => {
    h.state.rpcResp = { data: { success: true, bracket_size: 8, rounds: 3 }, error: null };

    const r = await tournamentService.start("t1");

    expect(h.state.rpcCalls[0]).toEqual({ nome: "start_tournament", args: { p_tournament_id: "t1" } });
    expect(r.rounds).toBe(3);
  });

  it("erro ao iniciar propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: new Error("faltam jogadores") };

    await expect(tournamentService.start("t1")).rejects.toThrow("faltam jogadores");
    expect(h.state.logs[0][1]).toBe("tournamentService.start");
  });
});

describe("tournamentService — placar", () => {
  it("envia o placar das duas partes", async () => {
    h.state.rpcResp = { data: { success: true, finished: false }, error: null };

    const r = await tournamentService.reportMatch("m1", 3, 1);

    expect(h.state.rpcCalls[0]).toEqual({
      nome: "report_tournament_match",
      args: { p_match_id: "m1", p_home_score: 3, p_away_score: 1 },
    });
    expect(r.finished).toBe(false);
  });

  it("aceita placar zerado", async () => {
    h.state.rpcResp = { data: { success: true }, error: null };

    await tournamentService.reportMatch("m1", 0, 0);

    expect(h.state.rpcCalls[0].args).toEqual({ p_match_id: "m1", p_home_score: 0, p_away_score: 0 });
  });

  it("sinaliza partida já decidida", async () => {
    h.state.rpcResp = { data: { success: false, already_decided: true }, error: null };

    const r = await tournamentService.reportMatch("m1", 1, 0);

    expect(r.already_decided).toBe(true);
  });

  it("sem corpo devolve falha segura", async () => {
    await expect(tournamentService.reportMatch("m1", 1, 1)).resolves.toEqual({ success: false });
  });

  it("erro ao registrar propaga com registro", async () => {
    h.state.rpcResp = { data: null, error: new Error("sem permissão") };

    await expect(tournamentService.reportMatch("m1", 1, 0)).rejects.toThrow("sem permissão");
    expect(h.state.logs[0][1]).toBe("tournamentService.reportMatch");
  });
});
