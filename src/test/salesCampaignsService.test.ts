import { beforeEach, describe, expect, it, vi } from "vitest";

type Res = { data: unknown; error: unknown };
const ok = (data: unknown): Res => ({ data, error: null });

const db = vi.hoisted(() => {
  const state: any = {
    leituras: new Map<string, any[]>(),
    inserts: [] as any[],
    upserts: [] as any[],
    rpcs: [] as any[],
    rpcPref: true,
    erro: null as any,
  };
  const responder = (table: string) => {
    if (state.erro) return { data: null, error: state.erro };
    const fila = state.leituras.get(table);
    if (fila && fila.length > 0) return fila.shift();
    return { data: null, error: null };
  };
  const builder = (table: string) => {
    const b: any = {
      select: () => b,
      eq: () => b,
      in: () => b,
      or: () => b,
      order: () => b,
      limit: () => b,
      insert: (payload: any) => { state.inserts.push({ table, payload }); return b; },
      update: (payload: any) => { state.inserts.push({ table, payload, op: "update" }); return b; },
      upsert: (payload: any, opts: any) => { state.upserts.push({ table, payload, opts }); return b; },
      delete: () => b,
      maybeSingle: async () => responder(table),
      single: async () => responder(table),
      then: (resolve: (v: any) => unknown) => {
        if (state.erro) return Promise.resolve({ data: null, error: state.erro }).then(resolve);
        const fila = state.leituras.get(table);
        const valor = fila && fila.length > 0 ? fila.shift() : { data: [], error: null };
        return Promise.resolve(valor).then(resolve);
      },
    };
    return b;
  };
  return {
    state,
    ler: (t: string, ...respostas: any[]) => state.leituras.set(t, respostas),
    reset: () => { state.leituras.clear(); state.inserts.length = 0; state.upserts.length = 0; state.rpcs.length = 0; state.rpcPref = true; state.erro = null; },
    from: vi.fn((t: string) => builder(t)),
    rpc: vi.fn(async (fn: string, args: any) => {
      state.rpcs.push({ fn, args });
      if (fn === "user_wants_in_app_notification") return ok(state.rpcPref);
      return ok(null);
    }),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: db.from, rpc: db.rpc, auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) } },
}));

const invokeEdgeSafe = vi.fn(async () => undefined);
vi.mock("@/lib/requestId", () => ({ invokeEdgeSafe: (...a: any[]) => invokeEdgeSafe(...(a as [])) }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const addXp = vi.fn(async () => undefined);
const addCoins = vi.fn(async () => undefined);
vi.mock("@/services/profilesService", () => ({
  profilesService: { addXp: (...a: any[]) => addXp(...(a as [])), addCoins: (...a: any[]) => addCoins(...(a as [])) },
}));

const { salesCampaignsService } = await import("@/services/salesCampaignsService");

const campanha = {
  id: "c1",
  name: "Meta de julho",
  metric_key: "sales",
  metric_unit: "R$",
  target_individual_default: 100,
  department_id: "d1",
  xp_reward: 50,
  coin_reward: 10,
  split_rule: { type: "proportional", xp_per_unit: 0, coin_per_unit: 0 },
};

/** Participante antes e depois da atualização de progresso. */
const progresso = (antes: any, depois: any) => db.ler("campaign_participants", ok(antes), ok(depois));

describe("salesCampaignsService", () => {
  beforeEach(() => {
    db.reset();
    vi.clearAllMocks();
  });

  it("progresso abaixo da meta não conclui nem premia", async () => {
    db.ler("sales_campaigns", ok(campanha));
    progresso({ id: "p1", progress: 10, target_adjusted: 100 }, { id: "p1", progress: 40, target_adjusted: 100 });

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 30 });

    expect(r.justCompleted).toBe(false);
    expect(addXp).not.toHaveBeenCalled();
    expect(db.state.rpcs.some((c: any) => c.fn === "recalc_campaign_progress")).toBe(true);
  });

  it("atingir a meta pela primeira vez credita XP e moedas e notifica", async () => {
    db.ler("sales_campaigns", ok(campanha));
    progresso({ id: "p1", progress: 90, target_adjusted: 100 }, { id: "p1", progress: 100, target_adjusted: 100 });

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 10 });

    expect(r.justCompleted).toBe(true);
    expect(addXp).toHaveBeenCalledWith("u1", 50, "campaign_sales", { kind: "campaign", sourceId: "p1" });
    expect(addCoins).toHaveBeenCalledWith("u1", 10, { kind: "campaign", sourceId: "p1" });
    const notif = db.state.inserts.find((i: any) => i.table === "notifications" && i.payload?.type === "campaign_completed");
    expect(notif.payload.title).toContain("Meta concluída");
  });

  it("split_rule por unidade rende mais que o prêmio fixo", async () => {
    db.ler("sales_campaigns", ok({ ...campanha, split_rule: { type: "proportional", xp_per_unit: 2, coin_per_unit: 1 } }));
    progresso({ id: "p1", progress: 0, target_adjusted: 100 }, { id: "p1", progress: 100, target_adjusted: 100 });

    await salesCampaignsService.logProgress({ campaignId: "c1", delta: 100 });

    expect(addXp).toHaveBeenCalledWith("u1", 200, "campaign_sales", { kind: "campaign", sourceId: "p1" });
    expect(addCoins).toHaveBeenCalledWith("u1", 100, { kind: "campaign", sourceId: "p1" });
  });

  it("meta já concluída antes não credita recompensa de novo", async () => {
    db.ler("sales_campaigns", ok(campanha));
    progresso(
      { id: "p1", progress: 100, target_adjusted: 100, completed_at: "2024-07-01" },
      { id: "p1", progress: 120, target_adjusted: 100 },
    );

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 20 });

    expect(r.justCompleted).toBe(false);
    expect(addXp).not.toHaveBeenCalled();
    expect(addCoins).not.toHaveBeenCalled();
  });

  it("cruzamento de 50% devolve o marco atingido e notifica", async () => {
    db.ler("sales_campaigns", ok(campanha));
    progresso({ id: "p1", progress: 40, target_adjusted: 100 }, { id: "p1", progress: 55, target_adjusted: 100 });

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 15 });

    expect(r.milestoneCrossed).toBe(50);
    const notif = db.state.inserts.find((i: any) => i.payload?.type === "campaign_milestone");
    expect(notif.payload.data.milestone).toBe(50);
  });

  it("um salto grande dispara o primeiro marco cruzado", async () => {
    db.ler("sales_campaigns", ok(campanha));
    progresso({ id: "p1", progress: 0, target_adjusted: 100 }, { id: "p1", progress: 80, target_adjusted: 100 });

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 80 });
    expect(r.milestoneCrossed).toBe(25);
  });

  it("chegar a 100% não dispara marco, só a conclusão", async () => {
    db.ler("sales_campaigns", ok(campanha));
    progresso({ id: "p1", progress: 0, target_adjusted: 100 }, { id: "p1", progress: 100, target_adjusted: 100 });

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 100 });
    expect(r.milestoneCrossed).toBeNull();
  });

  it("preferência de notificação indisponível não bloqueia o aviso", async () => {
    db.state.rpcPref = true;
    db.ler("sales_campaigns", ok(campanha));
    progresso({ id: "p1", progress: 90, target_adjusted: 100 }, { id: "p1", progress: 100, target_adjusted: 100 });

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 10 });
    expect(r.justCompleted).toBe(true);
    expect(db.state.inserts.some((i: any) => i.payload?.type === "campaign_completed")).toBe(true);
  });

  it("usuário que desativou a notificação não recebe aviso", async () => {
    db.state.rpcPref = false;
    db.ler("sales_campaigns", ok(campanha));
    progresso({ id: "p1", progress: 90, target_adjusted: 100 }, { id: "p1", progress: 100, target_adjusted: 100 });

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 10 });
    expect(r.justCompleted).toBe(true);
    expect(db.state.inserts.some((i: any) => i.payload?.type === "campaign_completed")).toBe(false);
  });

  it("inscrição em massa usa o departamento e respeita quem desativou o aviso", async () => {
    db.ler(
      "sales_campaigns",
      ok(campanha),
      "team_members" as any,
    );
    db.ler("team_members", ok([{ user_id: "u1" }, { user_id: "u2" }, { user_id: "u1" }, { user_id: null }]));
    db.ler("notification_preferences", ok([{ user_id: "u2", in_app_enabled: false, type_preferences: null }]));

    const r = await salesCampaignsService.bulkEnroll("c1");

    expect(r.enrolled).toBe(2);
    const notif = db.state.inserts.find((i: any) => i.table === "notifications");
    expect(notif.payload).toHaveLength(1);
    expect(notif.payload[0].user_id).toBe("u1");
  });

  it("campanha sem departamento alcança todos os perfis", async () => {
    db.ler("sales_campaigns", ok({ ...campanha, department_id: null }));
    db.ler("profiles_public", ok([{ id: "u1" }, { id: "u2" }]));

    const r = await salesCampaignsService.bulkEnroll("c1");
    expect(r.enrolled).toBe(2);
  });

  it("departamento vazio não grava inscrição", async () => {
    db.ler("sales_campaigns", ok(campanha));
    db.ler("team_members", ok([]));

    await expect(salesCampaignsService.bulkEnroll("c1")).resolves.toEqual({ enrolled: 0 });
    expect(db.state.upserts).toHaveLength(0);
  });

  it("campanha inexistente não inscreve ninguém", async () => {
    db.ler("sales_campaigns", ok(null));
    await expect(salesCampaignsService.bulkEnroll("c-x")).rejects.toThrow("Campanha não encontrada");
  });

  it("aceitar a meta grava o alvo ajustado e limpa a recusa", async () => {
    db.ler("sales_campaigns", ok({ ...campanha, target_individual_default: 100 }));
    db.ler("campaign_participants", ok({ campaign_id: "c1", user_id: "u1", target_adjusted: 150 }));

    const r = await salesCampaignsService.acceptGoal("c1", 150);

    expect(r.target_adjusted).toBe(150);
    const up = db.state.upserts[0];
    expect(up.payload.declined_at).toBeNull();
    expect(up.payload.accepted_at).toBeTruthy();
  });

  it("recusar a meta registra a recusa e limpa o aceite", async () => {
    db.ler("campaign_participants", ok({ campaign_id: "c1", user_id: "u1" }));

    await salesCampaignsService.declineGoal("c1");

    const up = db.state.upserts[0];
    expect(up.payload.declined_at).toBeTruthy();
    expect(up.payload.accepted_at).toBeNull();
  });

  it("participantes trazem o perfil junto e lista vazia não consulta perfis", async () => {
    db.ler("campaign_participants", ok([]));
    await expect(salesCampaignsService.listParticipants("c1")).resolves.toEqual([]);

    db.ler(
      "campaign_participants",
      ok([{ id: "p1", user_id: "u1" }, { id: "p2", user_id: "u9" }]),
    );
    db.ler("profiles_public", ok([{ id: "u1", display_name: "Ana", avatar_url: null, level: 3 }]));

    const lista = await salesCampaignsService.listParticipants("c1");
    expect(lista[0].profile?.display_name).toBe("Ana");
    expect(lista[1].profile).toBeNull();
  });

  it("erro na consulta de progresso é propagado em vez de sumir", async () => {
    db.state.erro = { message: "sem permissão" };
    await expect(salesCampaignsService.getMyParticipation("c1")).rejects.toBeTruthy();
  });

  it("listar campanhas com falha devolve lista vazia em vez de estourar a tela", async () => {
    db.state.erro = { message: "sem permissão" };
    await expect(salesCampaignsService.list()).resolves.toEqual([]);
  });
});
