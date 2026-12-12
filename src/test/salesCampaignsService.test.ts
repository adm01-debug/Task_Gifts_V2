import { beforeEach, describe, expect, it, vi } from "vitest";

type Res = { data: unknown; error: unknown };
const ok = (data: unknown): Res => ({ data, error: null });

const db = vi.hoisted(() => {
  const state: any = {
    leituras: new Map<string, any[]>(),
    inserts: [] as any[],
    upserts: [] as any[],
    rpcs: [] as any[],
    rpcRespostas: new Map<string, any[]>(),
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
    lerRpc: (fn: string, ...respostas: any[]) => state.rpcRespostas.set(fn, respostas),
    reset: () => { state.leituras.clear(); state.inserts.length = 0; state.upserts.length = 0; state.rpcs.length = 0; state.rpcRespostas.clear(); state.rpcPref = true; state.erro = null; },
    from: vi.fn((t: string) => builder(t)),
    rpc: vi.fn(async (fn: string, args: any) => {
      state.rpcs.push({ fn, args });
      if (fn === "user_wants_in_app_notification") return ok(state.rpcPref);
      const fila = state.rpcRespostas.get(fn);
      if (fila && fila.length > 0) return fila.shift();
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

  const resultado = (over: Record<string, unknown> = {}) => ({
    participant: { id: "p1", progress: 40, target_adjusted: 100, xp_earned: 0, coins_earned: 0, completed_at: null },
    just_completed: false,
    milestone_crossed: null,
    xp_awarded: 0,
    coins_awarded: 0,
    ...over,
  });

  it("progresso abaixo da meta não conclui nem premia", async () => {
    db.ler("sales_campaigns", ok(campanha));
    db.lerRpc("log_campaign_progress", ok(resultado({ milestone_crossed: 25 })));

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 30 });

    expect(r.justCompleted).toBe(false);
    expect(addXp).not.toHaveBeenCalled();
    expect(addCoins).not.toHaveBeenCalled();
    const chamada = db.state.rpcs.find((c: any) => c.fn === "log_campaign_progress");
    expect(chamada.args).toEqual({
      p_campaign_id: "c1",
      p_delta: 30,
      p_user_id: null,
      p_source: "manual",
      p_reference_id: null,
      p_note: null,
    });
  });

  it("notifica o marco devolvido pelo servidor", async () => {
    db.ler("sales_campaigns", ok(campanha));
    db.lerRpc("log_campaign_progress", ok(resultado({ participant: { id: "p1", progress: 55, target_adjusted: 100 }, milestone_crossed: 50 })));

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 15 });

    expect(r.milestoneCrossed).toBe(50);
    const notif = db.state.inserts.find((i: any) => i.payload?.type === "campaign_milestone");
    expect(notif.payload.data.milestone).toBe(50);
  });

  it("atingir a meta notifica o prêmio creditado pelo servidor", async () => {
    db.ler("sales_campaigns", ok(campanha));
    db.lerRpc("log_campaign_progress", ok(resultado({
      participant: { id: "p1", progress: 100, target_adjusted: 100, completed_at: "2026-12-13T10:00:00Z" },
      just_completed: true,
      xp_awarded: 200,
      coins_awarded: 100,
    })));

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 10 });

    expect(r.justCompleted).toBe(true);
    // Quem credita é o servidor: o cliente não chama addXp/addCoins.
    expect(addXp).not.toHaveBeenCalled();
    expect(addCoins).not.toHaveBeenCalled();
    const notif = db.state.inserts.find((i: any) => i.table === "notifications" && i.payload?.type === "campaign_completed");
    expect(notif.payload.title).toContain("Meta concluída");
    expect(notif.payload.message).toContain("+200 XP");
    expect(notif.payload.message).toContain("+100 moedas");
  });

  it("meta já concluída antes não notifica de novo", async () => {
    db.ler("sales_campaigns", ok(campanha));
    db.lerRpc("log_campaign_progress", ok(resultado({ participant: { id: "p1", progress: 120, target_adjusted: 100, completed_at: "2024-07-01" } })));

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 20 });

    expect(r.justCompleted).toBe(false);
    expect(db.state.inserts.some((i: any) => i.payload?.type === "campaign_completed")).toBe(false);
  });

  it("chegar a 100% não dispara marco, só a conclusão", async () => {
    db.ler("sales_campaigns", ok(campanha));
    db.lerRpc("log_campaign_progress", ok(resultado({
      participant: { id: "p1", progress: 100, target_adjusted: 100, completed_at: "2026-12-13T10:00:00Z" },
      just_completed: true,
      milestone_crossed: null,
      xp_awarded: 50,
      coins_awarded: 10,
    })));

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 100 });
    expect(r.milestoneCrossed).toBeNull();
  });

  it("erro da RPC de progresso é propagado", async () => {
    db.ler("sales_campaigns", ok(campanha));
    db.lerRpc("log_campaign_progress", { data: null, error: { message: "só o próprio participante pode registrar o seu progresso" } });

    await expect(salesCampaignsService.logProgress({ campaignId: "c1", delta: 10 })).rejects.toMatchObject({
      message: "só o próprio participante pode registrar o seu progresso",
    });
  });

  it("usuário que desativou a notificação não recebe aviso", async () => {
    db.state.rpcPref = false;
    db.ler("sales_campaigns", ok(campanha));
    db.lerRpc("log_campaign_progress", ok(resultado({
      participant: { id: "p1", progress: 100, target_adjusted: 100, completed_at: "2026-12-13T10:00:00Z" },
      just_completed: true,
      xp_awarded: 50,
      coins_awarded: 10,
    })));

    const r = await salesCampaignsService.logProgress({ campaignId: "c1", delta: 10 });
    expect(r.justCompleted).toBe(true);
    expect(db.state.inserts.some((i: any) => i.payload?.type === "campaign_completed")).toBe(false);
  });

  it("inscrição em massa respeita quem desativou o aviso", async () => {
    db.ler("sales_campaigns", ok(campanha));
    db.lerRpc("bulk_enroll_campaign", ok({ success: true, enrolled: 2 }));
    db.ler("campaign_participants", ok([{ user_id: "u1" }, { user_id: "u2" }, { user_id: "u1" }]));
    db.ler("notification_preferences", ok([{ user_id: "u2", in_app_enabled: false, type_preferences: null }]));

    const r = await salesCampaignsService.bulkEnroll("c1");

    expect(r.enrolled).toBe(2);
    const notif = db.state.inserts.find((i: any) => i.table === "notifications");
    expect(notif.payload).toHaveLength(1);
    expect(notif.payload[0].user_id).toBe("u1");
  });

  it("campanha sem inscritos não notifica ninguém", async () => {
    db.ler("sales_campaigns", ok(campanha));
    db.lerRpc("bulk_enroll_campaign", ok({ success: true, enrolled: 0 }));

    await expect(salesCampaignsService.bulkEnroll("c1")).resolves.toEqual({ enrolled: 0 });
    expect(db.state.inserts).toHaveLength(0);
  });

  it("campanha inexistente não inscreve ninguém", async () => {
    db.ler("sales_campaigns", ok(null));
    await expect(salesCampaignsService.bulkEnroll("c1")).rejects.toThrow("Campanha não encontrada");
  });

  it("aceitar a meta delega o alvo ajustado à RPC", async () => {
    db.lerRpc("accept_campaign_goal", ok({ success: true, participant: { campaign_id: "c1", user_id: "u1", target_adjusted: 150, accepted_at: "2026-12-13T10:00:00Z", declined_at: null } }));

    const r = await salesCampaignsService.acceptGoal("c1", 150);

    expect(r.target_adjusted).toBe(150);
    expect(db.state.rpcs[0]).toEqual({ fn: "accept_campaign_goal", args: { p_campaign_id: "c1", p_target: 150 } });
    expect(db.state.upserts).toHaveLength(0);
  });

  it("recusar a meta delega à RPC", async () => {
    db.lerRpc("decline_campaign_goal", ok({ success: true }));

    await salesCampaignsService.declineGoal("c1");

    expect(db.state.rpcs[0]).toEqual({ fn: "decline_campaign_goal", args: { p_campaign_id: "c1" } });
    expect(db.state.upserts).toHaveLength(0);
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
