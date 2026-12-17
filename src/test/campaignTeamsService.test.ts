import { beforeEach, describe, expect, it, vi } from "vitest";
import { campaignTeamsService } from "@/services/campaignTeamsService";

const db = vi.hoisted(() => {
  const state: any = { porTabela: new Map<string, any>(), rpcs: new Map<string, any>(), calls: [] as any[] };
  const resposta = (t: string) => state.porTabela.get(t) ?? { data: [], error: null };

  const make = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "order", "limit", "update", "delete", "insert", "upsert"]) {
      b[op] = (...a: any[]) => {
        state.calls.push({ op, args: a, tabela });
        return b;
      };
    }
    b.maybeSingle = () => {
      state.calls.push({ op: "maybeSingle", args: [], tabela });
      return Promise.resolve(resposta(tabela));
    };
    b.then = (ok: any, err: any) => Promise.resolve(resposta(tabela)).then(ok, err);
    return b;
  };

  return {
    state,
    from: (t: string) => make(t),
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args] });
      return Promise.resolve(state.rpcs.get(nome) ?? { data: null, error: null });
    },
    definir: (t: string, r: any) => state.porTabela.set(t, r),
    definirRpc: (n: string, r: any) => state.rpcs.set(n, r),
  };
});

const espiao = vi.hoisted(() => ({ apiError: vi.fn() }));
const auth = vi.hoisted(() => ({ getUser: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: db.from, rpc: db.rpc, auth: { getUser: auth.getUser } },
}));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: espiao.apiError } }));

const chamadas = (tabela: string, op: string) =>
  db.state.calls.filter((c: any) => c.tabela === tabela && c.op === op).map((c: any) => c.args);

beforeEach(() => {
  db.state.porTabela.clear();
  db.state.rpcs.clear();
  db.state.calls.length = 0;
  espiao.apiError.mockClear();
  auth.getUser.mockReset();
  auth.getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
});

describe("campaignTeamsService.list", () => {
  it("ordena pelo ranking e nunca lança", async () => {
    db.definir("campaign_teams", { data: [{ id: "t1" }], error: null });

    await expect(campaignTeamsService.list("c1")).resolves.toEqual([{ id: "t1" }]);
    expect(chamadas("campaign_teams", "eq")).toEqual([["campaign_id", "c1"]]);
    expect(chamadas("campaign_teams", "order")).toEqual([["rank_position", { ascending: true, nullsFirst: false }]]);
  });

  it("erro vira lista vazia com log", async () => {
    db.definir("campaign_teams", { data: null, error: { message: "x" } });

    await expect(campaignTeamsService.list("c1")).resolves.toEqual([]);
    expect(espiao.apiError).toHaveBeenCalledWith("list campaign_teams", { message: "x" }, "campaignTeamsService");
  });

  it("resposta nula vira lista vazia", async () => {
    db.definir("campaign_teams", { data: null, error: null });

    await expect(campaignTeamsService.list("c1")).resolves.toEqual([]);
  });
});

describe("campaignTeamsService.listByCampaigns", () => {
  it("sem campanhas não consulta o banco", async () => {
    await expect(campaignTeamsService.listByCampaigns([])).resolves.toEqual([]);
    expect(db.state.calls).toHaveLength(0);
  });

  it("descarta vazios e repetidos antes da consulta", async () => {
    db.definir("campaign_teams", { data: [], error: null });

    await campaignTeamsService.listByCampaigns(["c1", "c1", "", "c2"]);

    expect(chamadas("campaign_teams", "in")[0]).toEqual(["campaign_id", ["c1", "c2"]]);
  });

  it("só ids vazios também não consulta", async () => {
    await expect(campaignTeamsService.listByCampaigns(["", ""])).resolves.toEqual([]);
    expect(db.state.calls).toHaveLength(0);
  });

  it("erro vira lista vazia com log", async () => {
    db.definir("campaign_teams", { data: null, error: { message: "x" } });

    await expect(campaignTeamsService.listByCampaigns(["c1"])).resolves.toEqual([]);
    expect(espiao.apiError).toHaveBeenCalledWith(
      "list campaign_teams by campaigns",
      { message: "x" },
      "campaignTeamsService",
    );
  });
});

describe("campaignTeamsService.countMembersByCampaigns", () => {
  it("sem campanhas devolve mapa vazio sem consultar", async () => {
    const mapa = await campaignTeamsService.countMembersByCampaigns([]);

    expect(mapa.size).toBe(0);
    expect(db.state.calls).toHaveLength(0);
  });

  it("agrupa a contagem por equipe no cliente", async () => {
    db.definir("campaign_team_members", {
      data: [{ team_id: "t1" }, { team_id: "t1" }, { team_id: "t2" }],
      error: null,
    });

    const mapa = await campaignTeamsService.countMembersByCampaigns(["c1"]);

    expect(mapa.get("t1")).toBe(2);
    expect(mapa.get("t2")).toBe(1);
  });

  it("busca apenas team_id", async () => {
    db.definir("campaign_team_members", { data: [], error: null });

    await campaignTeamsService.countMembersByCampaigns(["c1"]);

    expect(chamadas("campaign_team_members", "select")[0][0]).toBe("team_id");
  });

  it("erro devolve o mapa vazio já montado", async () => {
    db.definir("campaign_team_members", { data: null, error: { message: "x" } });

    const mapa = await campaignTeamsService.countMembersByCampaigns(["c1"]);

    expect(mapa.size).toBe(0);
    expect(espiao.apiError).toHaveBeenCalledWith(
      "count campaign_team_members",
      { message: "x" },
      "campaignTeamsService",
    );
  });
});

describe("campaignTeamsService.listMembers", () => {
  it("enriquece cada membro com o perfil público", async () => {
    db.definir("campaign_team_members", {
      data: [
        { id: "m1", user_id: "u1" },
        { id: "m2", user_id: "u2" },
      ],
      error: null,
    });
    db.definir("profiles_public", {
      data: [{ id: "u1", display_name: "Ana", avatar_url: null, level: 3 }],
      error: null,
    });

    const r = await campaignTeamsService.listMembers("c1");

    expect(r[0].profile).toEqual({ display_name: "Ana", avatar_url: null, level: 3 });
    expect(r[1].profile).toBeNull();
  });

  it("busca os perfis de uma vez pelos ids únicos", async () => {
    db.definir("campaign_team_members", {
      data: [{ id: "m1", user_id: "u1" }, { id: "m2", user_id: "u1" }],
      error: null,
    });
    db.definir("profiles_public", { data: [], error: null });

    await campaignTeamsService.listMembers("c1");

    expect(chamadas("profiles_public", "in")[0]).toEqual(["id", ["u1"]]);
    expect(chamadas("profiles_public", "select")[0][0]).toBe("id, display_name, avatar_url, level");
  });

  it("sem membros não busca perfis", async () => {
    db.definir("campaign_team_members", { data: [], error: null });

    await expect(campaignTeamsService.listMembers("c1")).resolves.toEqual([]);
    expect(chamadas("profiles_public", "in")).toHaveLength(0);
  });

  it("erro vira lista vazia com log", async () => {
    db.definir("campaign_team_members", { data: null, error: { message: "x" } });

    await expect(campaignTeamsService.listMembers("c1")).resolves.toEqual([]);
    expect(espiao.apiError).toHaveBeenCalledWith("list campaign_team_members", { message: "x" }, "campaignTeamsService");
  });
});

describe("campaignTeamsService.create / update / remove", () => {
  it("create grava o autor logado", async () => {
    db.definir("campaign_teams", { data: { id: "t1" }, error: null });

    const r = await campaignTeamsService.create({ campaign_id: "c1", name: "Time A", target_team: 100 });

    expect(r).toEqual({ id: "t1" });
    const payload = chamadas("campaign_teams", "insert")[0][0];
    expect(payload.created_by).toBe("u1");
    expect(payload.name).toBe("Time A");
  });

  it("create sem sessão grava autor nulo", async () => {
    auth.getUser.mockResolvedValue({ data: { user: null } });
    db.definir("campaign_teams", { data: { id: "t1" }, error: null });

    await campaignTeamsService.create({ campaign_id: "c1", name: "Time A", target_team: 100 });

    expect(chamadas("campaign_teams", "insert")[0][0].created_by).toBeNull();
  });

  it("create relança erro do banco", async () => {
    db.definir("campaign_teams", { data: null, error: { message: "dup" } });

    await expect(campaignTeamsService.create({ campaign_id: "c1", name: "x", target_team: 1 })).rejects.toEqual({
      message: "dup",
    });
  });

  it("update filtra pelo id e devolve o registro", async () => {
    db.definir("campaign_teams", { data: { id: "t1", name: "Novo" }, error: null });

    await expect(campaignTeamsService.update("t1", { name: "Novo" })).resolves.toMatchObject({ name: "Novo" });
    expect(chamadas("campaign_teams", "eq")).toEqual([["id", "t1"]]);
  });

  it("update relança erro do banco", async () => {
    db.definir("campaign_teams", { data: null, error: { message: "x" } });

    await expect(campaignTeamsService.update("t1", { name: "y" })).rejects.toEqual({ message: "x" });
  });

  it("remove apaga pela chave primária", async () => {
    db.definir("campaign_teams", { data: null, error: null });

    await campaignTeamsService.remove("t1");

    expect(chamadas("campaign_teams", "delete")).toHaveLength(1);
    expect(chamadas("campaign_teams", "eq")).toEqual([["id", "t1"]]);
  });

  it("remove relança erro do banco", async () => {
    db.definir("campaign_teams", { data: null, error: { message: "fk" } });

    await expect(campaignTeamsService.remove("t1")).rejects.toEqual({ message: "fk" });
  });
});

describe("campaignTeamsService.setMembers", () => {
  it("sem usuários não grava nem recalcula", async () => {
    await expect(campaignTeamsService.setMembers({ campaignId: "c1", teamId: "t1", userIds: [] })).resolves.toBe(0);
    expect(db.state.calls).toHaveLength(0);
  });

  it("deduplica usuários e faz upsert com o conflito correto", async () => {
    db.definir("campaign_team_members", { data: null, error: null });

    const n = await campaignTeamsService.setMembers({
      campaignId: "c1",
      teamId: "t1",
      userIds: ["u1", "u2", "u1"],
    });

    expect(n).toBe(2);
    const [rows, opts] = chamadas("campaign_team_members", "upsert")[0];
    expect(rows).toHaveLength(2);
    expect(opts).toEqual({ onConflict: "campaign_id,user_id" });
  });

  it("recalcula o ranking depois de gravar", async () => {
    db.definir("campaign_team_members", { data: null, error: null });

    await campaignTeamsService.setMembers({ campaignId: "c1", teamId: "t1", userIds: ["u1"] });

    const rpc = db.state.calls.find((c: any) => c.op === "rpc");
    expect(rpc.args).toEqual(["recalc_campaign_teams", { _campaign_id: "c1" }]);
  });

  it("relança erro do upsert", async () => {
    db.definir("campaign_team_members", { data: null, error: { message: "rls" } });

    await expect(campaignTeamsService.setMembers({ campaignId: "c1", teamId: "t1", userIds: ["u1"] })).rejects.toEqual(
      { message: "rls" },
    );
  });
});

describe("campaignTeamsService.removeMember", () => {
  it("filtra campanha e usuário, depois recalcula", async () => {
    db.definir("campaign_team_members", { data: null, error: null });

    await campaignTeamsService.removeMember({ campaignId: "c1", userId: "u1" });

    expect(chamadas("campaign_team_members", "eq")).toEqual([
      ["campaign_id", "c1"],
      ["user_id", "u1"],
    ]);
    expect(db.state.calls.some((c: any) => c.op === "rpc")).toBe(true);
  });

  it("relança erro do delete sem recalcular", async () => {
    db.definir("campaign_team_members", { data: null, error: { message: "x" } });

    await expect(campaignTeamsService.removeMember({ campaignId: "c1", userId: "u1" })).rejects.toEqual({
      message: "x",
    });
    expect(db.state.calls.some((c: any) => c.op === "rpc")).toBe(false);
  });
});

describe("campaignTeamsService.recalc", () => {
  it("chama a RPC de recálculo", async () => {
    await campaignTeamsService.recalc("c1");

    const rpc = db.state.calls.find((c: any) => c.op === "rpc");
    expect(rpc.args).toEqual(["recalc_campaign_teams", { _campaign_id: "c1" }]);
  });

  it("relança erro da RPC", async () => {
    db.definirRpc("recalc_campaign_teams", { data: null, error: { message: "x" } });

    await expect(campaignTeamsService.recalc("c1")).rejects.toEqual({ message: "x" });
  });
});

describe("campaignTeamsService.awardTeamSplit", () => {
  it("devolve o resultado da RPC", async () => {
    db.definirRpc("award_campaign_team_split", {
      data: { teams_awarded: 2, members_awarded: 8 },
      error: null,
    });

    await expect(campaignTeamsService.awardTeamSplit("c1")).resolves.toEqual({
      teams_awarded: 2,
      members_awarded: 8,
    });
  });

  it("resposta nula vira rateio zerado", async () => {
    await expect(campaignTeamsService.awardTeamSplit("c1")).resolves.toEqual({
      teams_awarded: 0,
      members_awarded: 0,
    });
  });

  it("relança erro da RPC", async () => {
    db.definirRpc("award_campaign_team_split", { data: null, error: { message: "x" } });

    await expect(campaignTeamsService.awardTeamSplit("c1")).rejects.toEqual({ message: "x" });
  });
});

describe("campaignTeamsService.listSplitBatches", () => {
  it("limita a 50 mais recentes", async () => {
    db.definir("campaign_team_split_batches", { data: [], error: null });

    await campaignTeamsService.listSplitBatches("c1");

    expect(chamadas("campaign_team_split_batches", "order")).toEqual([["created_at", { ascending: false }]]);
    expect(chamadas("campaign_team_split_batches", "limit")).toEqual([[50]]);
  });

  it("erro vira lista vazia com log", async () => {
    db.definir("campaign_team_split_batches", { data: null, error: { message: "x" } });

    await expect(campaignTeamsService.listSplitBatches("c1")).resolves.toEqual([]);
    expect(espiao.apiError).toHaveBeenCalledWith(
      "list campaign_team_split_batches",
      { message: "x" },
      "campaignTeamsService",
    );
  });
});

describe("campaignTeamsService.listSplitEntries", () => {
  it("ordena por situação e por XP decrescente", async () => {
    db.definir("campaign_team_split_entries", { data: [], error: null });

    await campaignTeamsService.listSplitEntries("b1");

    expect(chamadas("campaign_team_split_entries", "order")).toEqual([
      ["outcome", { ascending: true }],
      ["xp_allocated", { ascending: false }],
    ]);
    expect(chamadas("campaign_team_split_entries", "eq")).toEqual([["batch_id", "b1"]]);
  });

  it("erro vira lista vazia com log", async () => {
    db.definir("campaign_team_split_entries", { data: null, error: { message: "x" } });

    await expect(campaignTeamsService.listSplitEntries("b1")).resolves.toEqual([]);
    expect(espiao.apiError).toHaveBeenCalledWith(
      "list campaign_team_split_entries",
      { message: "x" },
      "campaignTeamsService",
    );
  });
});

describe("campaignTeamsService.revertSplitBatch", () => {
  it("repassa o lote e o motivo aparado", async () => {
    db.definirRpc("revert_campaign_team_split", { data: { reverted: true }, error: null });

    await campaignTeamsService.revertSplitBatch("b1", "  erro de cadastro  ");

    const rpc = db.state.calls.find((c: any) => c.op === "rpc");
    expect(rpc.args).toEqual(["revert_campaign_team_split", { _batch_id: "b1", _reason: "erro de cadastro" }]);
  });

  it("motivo vazio vira nulo", async () => {
    db.definirRpc("revert_campaign_team_split", { data: { reverted: true }, error: null });

    await campaignTeamsService.revertSplitBatch("b1", "   ");

    const rpc = db.state.calls.find((c: any) => c.op === "rpc");
    expect(rpc.args[1]._reason).toBeNull();
  });

  it("sem motivo também vira nulo", async () => {
    db.definirRpc("revert_campaign_team_split", { data: { reverted: true }, error: null });

    await campaignTeamsService.revertSplitBatch("b1");

    const rpc = db.state.calls.find((c: any) => c.op === "rpc");
    expect(rpc.args[1]._reason).toBeNull();
  });

  it("resposta nula vira lote não encontrado", async () => {
    await expect(campaignTeamsService.revertSplitBatch("b1")).resolves.toEqual({
      reverted: false,
      reason: "batch_not_found",
    });
  });

  it("erro vai para o log e é relançado", async () => {
    const erro = { message: "x" };
    db.definirRpc("revert_campaign_team_split", { data: null, error: erro });

    await expect(campaignTeamsService.revertSplitBatch("b1")).rejects.toEqual(erro);
    expect(espiao.apiError).toHaveBeenCalledWith("revert_campaign_team_split", erro, "campaignTeamsService");
  });
});
