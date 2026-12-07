import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { rows: new Map(), error: null, rpc: new Map(), rpcArgs: [], rpcError: null, inValues: [] };
  const builder = (table: string) => {
    const b: any = {
      select() { return b; },
      eq() { return b; },
      in(_c: string, vals: unknown[]) { state.inValues.push(vals); return b; },
      order() { return b; },
      limit() { return b; },
      then(onFulfilled: any) {
        return Promise.resolve({ data: state.rows.get(table) ?? [], error: state.error }).then(onFulfilled);
      },
    };
    return b;
  };
  return { state, builder };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => h.builder(t),
    rpc: (n: string, args: unknown) => {
      h.state.rpcArgs.push({ n, args });
      return Promise.resolve({ data: h.state.rpc.get(n) ?? null, error: h.state.rpcError });
    },
  },
}));
vi.mock("@/services/loggingService", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), apiError: vi.fn() },
}));

describe("campaignTeamsService.countMembersByCampaigns", () => {
  let svc: any;
  beforeEach(async () => {
    h.state.rows.clear();
    h.state.error = null;
    h.state.inValues.length = 0;
    svc = (await import("@/services/campaignTeamsService")).campaignTeamsService;
  });

  it("lista vazia não consulta o banco", async () => {
    const r = await svc.countMembersByCampaigns([]);
    expect(r.size).toBe(0);
    expect(h.state.inValues).toHaveLength(0);
  });

  it("ignora ids vazios e repetidos", async () => {
    await svc.countMembersByCampaigns(["c1", "c1", "", undefined as never]);
    expect(h.state.inValues[0]).toEqual(["c1"]);
  });

  it("agrupa os membros por equipe", async () => {
    h.state.rows.set("campaign_team_members", [
      { team_id: "t1" }, { team_id: "t1" }, { team_id: "t2" },
    ]);

    const r = await svc.countMembersByCampaigns(["c1"]);

    expect(r.get("t1")).toBe(2);
    expect(r.get("t2")).toBe(1);
    expect(r.get("t3")).toBeUndefined();
  });

  it("falha de leitura devolve mapa vazio em vez de derrubar a tela", async () => {
    h.state.error = { message: "fora do ar" };
    const r = await svc.countMembersByCampaigns(["c1"]);
    expect(r.size).toBe(0);
  });
});

describe("campaignTeamsService.awardTeamSplit", () => {
  let svc: any;
  beforeEach(async () => {
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.rpcError = null;
    svc = (await import("@/services/campaignTeamsService")).campaignTeamsService;
  });

  it("devolve a contagem de equipes e membros premiados", async () => {
    h.state.rpc.set("award_campaign_team_split", { teams_awarded: 2, members_awarded: 9 });

    await expect(svc.awardTeamSplit("c1")).resolves.toEqual({ teams_awarded: 2, members_awarded: 9 });
    expect(h.state.rpcArgs[0]).toEqual({ n: "award_campaign_team_split", args: { _campaign_id: "c1" } });
  });

  it("sem corpo não inventa números", async () => {
    await expect(svc.awardTeamSplit("c1")).resolves.toEqual({ teams_awarded: 0, members_awarded: 0 });
  });

  it("erro propagam para a tela poder avisar", async () => {
    h.state.rpcError = { message: "sem papel admin" };
    await expect(svc.awardTeamSplit("c1")).rejects.toBeTruthy();
  });
});

describe("campaignTeamsService.revertSplitBatch", () => {
  let svc: any;
  beforeEach(async () => {
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.rpcError = null;
    svc = (await import("@/services/campaignTeamsService")).campaignTeamsService;
  });

  it("envia o motivo sem espaços sobrando", async () => {
    h.state.rpc.set("revert_campaign_team_split", { reverted: true });

    await svc.revertSplitBatch("b1", "  erro de cadastro  ");

    expect(h.state.rpcArgs[0].args).toEqual({ _batch_id: "b1", _reason: "erro de cadastro" });
  });

  it("motivo em branco vira nulo", async () => {
    h.state.rpc.set("revert_campaign_team_split", { reverted: true });

    await svc.revertSplitBatch("b1", "   ");

    expect(h.state.rpcArgs[0].args._reason).toBeNull();
  });

  it("lote inexistente devolve motivo controlado", async () => {
    await expect(svc.revertSplitBatch("b1")).resolves.toEqual({ reverted: false, reason: "batch_not_found" });
  });
});

describe("campaignTeamsService listagens com erro", () => {
  let svc: any;
  beforeEach(async () => {
    h.state.rows.clear();
    h.state.error = { message: "fora do ar" };
    svc = (await import("@/services/campaignTeamsService")).campaignTeamsService;
  });

  it("histórico de rateio vazio em vez de estourar", async () => {
    await expect(svc.listSplitBatches("c1")).resolves.toEqual([]);
  });

  it("linhas do lote vazias em vez de estourar", async () => {
    await expect(svc.listSplitEntries("b1")).resolves.toEqual([]);
  });

  it("membros vazios em vez de estourar", async () => {
    await expect(svc.listMembers("c1")).resolves.toEqual([]);
  });
});
