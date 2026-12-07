import { beforeEach, describe, expect, it, vi } from "vitest";
import { ONBOARDING_STEPS, onboardingService } from "@/services/onboardingService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpc: [] as any[], logs: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "update", "insert"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpcFn: (nome: string, args: any) => { state.rpc.push({ nome, args }); return Promise.resolve({ error: null }); },
    log: (...a: any[]) => state.logs.push(a),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    ops: (t: string, op: string) => state.calls.filter((c: any) => c.tabela === t && c.op === op),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from, rpc: h.rpcFn } }));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: (...a: any[]) => h.log(...a), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

const progresso = (over: any = {}) => ({
  id: "p1", user_id: "u1", current_step: 0, completed_steps: [], rewards_claimed: [],
  started_at: "2026-01-01T00:00:00Z", completed_at: null, ...over });

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.rpc.length = 0;
  h.state.logs.length = 0;
});

describe("catálogo de passos", () => {
  it("tem 11 passos com id único", () => {
    expect(ONBOARDING_STEPS).toHaveLength(11);
    expect(new Set(ONBOARDING_STEPS.map((s) => s.id)).size).toBe(11);
  });

  it("todo passo tem título, descrição, ícone e recompensas positivas", () => {
    ONBOARDING_STEPS.forEach((s) => {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.description.length).toBeGreaterThan(0);
      expect(s.icon.length).toBeGreaterThan(0);
      expect(s.xpReward).toBeGreaterThan(0);
      expect(s.coinReward).toBeGreaterThan(0);
    });
  });

  it("as rotas informadas começam com barra", () => {
    ONBOARDING_STEPS.filter((s) => s.route).forEach((s) => expect(s.route?.startsWith("/")).toBe(true));
  });
});

describe("onboardingService — progresso", () => {
  it("busca o progresso do usuário", async () => {
    h.ler("onboarding_progress", { data: progresso(), error: null });

    const r = await onboardingService.getProgress("u1");

    expect(h.ops("onboarding_progress", "eq")[0].args).toEqual(["user_id", "u1"]);
    expect(r?.user_id).toBe("u1");
  });

  it("erro ao buscar devolve null e registra", async () => {
    h.ler("onboarding_progress", { data: null, error: { message: "rls" } });

    await expect(onboardingService.getProgress("u1")).resolves.toBeNull();
    expect(h.state.logs[0][0]).toBe("getProgress");
  });

  it("inicializa o progresso zerado", async () => {
    h.ler("onboarding_progress", { data: progresso(), error: null });

    await onboardingService.initProgress("u1");

    expect(h.ops("onboarding_progress", "insert")[0].args[0]).toEqual({
      user_id: "u1", current_step: 0, completed_steps: [], rewards_claimed: [],
    });
  });

  it("erro ao inicializar devolve null e registra", async () => {
    h.ler("onboarding_progress", { error: { message: "duplicado" } });

    await expect(onboardingService.initProgress("u1")).resolves.toBeNull();
    expect(h.state.logs[0][0]).toBe("initProgress");
  });

  it("sem progresso inicial não completa passo", async () => {
    h.ler("onboarding_progress", { data: null, error: null });

    await expect(onboardingService.completeStep("u1", "welcome")).resolves.toBe(false);
    expect(h.ops("onboarding_progress", "update")).toHaveLength(0);
  });

  it("completa um passo e avança o passo atual", async () => {
    h.ler("onboarding_progress", { data: progresso(), error: null }, { error: null });

    const r = await onboardingService.completeStep("u1", "welcome");

    const payload = h.ops("onboarding_progress", "update")[0].args[0];
    expect(r).toBe(true);
    expect(payload.completed_steps).toEqual(["welcome"]);
    expect(payload.current_step).toBe(1);
    expect(payload.completed_at).toBeNull();
  });

  it("passo repetido não duplica na lista", async () => {
    h.ler("onboarding_progress", { data: progresso({ completed_steps: ["welcome"] }), error: null }, { error: null });

    await onboardingService.completeStep("u1", "welcome");

    expect(h.ops("onboarding_progress", "update")[0].args[0].completed_steps).toEqual(["welcome"]);
  });

  it("o passo atual nunca passa do último índice", async () => {
    const todos = ONBOARDING_STEPS.map((s) => s.id);
    h.ler("onboarding_progress", { data: progresso({ completed_steps: todos }), error: null }, { error: null });

    await onboardingService.completeStep("u1", todos[0]);

    expect(h.ops("onboarding_progress", "update")[0].args[0].current_step).toBe(ONBOARDING_STEPS.length - 1);
  });

  it("completar o último passo encerra o onboarding", async () => {
    const todos = ONBOARDING_STEPS.map((s) => s.id).slice(0, -1);
    h.ler("onboarding_progress", { data: progresso({ completed_steps: todos }), error: null }, { error: null });

    await onboardingService.completeStep("u1", ONBOARDING_STEPS[ONBOARDING_STEPS.length - 1].id);

    expect(Number.isNaN(Date.parse(h.ops("onboarding_progress", "update")[0].args[0].completed_at))).toBe(false);
  });

  it("erro ao gravar devolve false e registra", async () => {
    h.ler("onboarding_progress", { data: progresso(), error: null }, { error: { message: "x" } });

    await expect(onboardingService.completeStep("u1", "welcome")).resolves.toBe(false);
    expect(h.state.logs[0][0]).toBe("completeStep");
  });
});

describe("onboardingService.claimReward", () => {
  it("recusa quando não há progresso", async () => {
    h.ler("onboarding_progress", { data: null, error: null });

    await expect(onboardingService.claimReward("u1", "welcome")).resolves.toBe(false);
    expect(h.state.rpc).toHaveLength(0);
  });

  it("recusa recompensa já resgatada", async () => {
    h.ler("onboarding_progress", { data: progresso({ completed_steps: ["welcome"], rewards_claimed: ["welcome"] }), error: null });

    await expect(onboardingService.claimReward("u1", "welcome")).resolves.toBe(false);
    expect(h.state.rpc).toHaveLength(0);
  });

  it("recusa passo ainda não concluído", async () => {
    h.ler("onboarding_progress", { data: progresso(), error: null });

    await expect(onboardingService.claimReward("u1", "welcome")).resolves.toBe(false);
    expect(h.state.rpc).toHaveLength(0);
    expect(h.ops("onboarding_progress", "update")).toHaveLength(0);
  });

  it("recusa passo inexistente", async () => {
    h.ler("onboarding_progress", { data: progresso({ completed_steps: ["inexistente"] }), error: null });

    await expect(onboardingService.claimReward("u1", "inexistente")).resolves.toBe(false);
    expect(h.ops("onboarding_progress", "update")).toHaveLength(0);
  });

  it("marca o resgate e credita XP e coins pelo passo correto", async () => {
    h.ler("onboarding_progress", { data: progresso({ completed_steps: ["welcome"] }), error: null }, { error: null });

    const r = await onboardingService.claimReward("u1", "welcome");

    expect(r).toBe(true);
    expect(h.ops("onboarding_progress", "update")[0].args[0]).toEqual({ rewards_claimed: ["welcome"] });
    expect(h.state.rpc.map((c: any) => c.nome).sort()).toEqual(["add_coins", "add_xp"]);
    h.state.rpc.forEach((c: any) => expect(c.args).toEqual({ p_user_id: "u1", p_kind: "onboard", p_source_id: "welcome" }));
  });

  it("erro ao marcar o resgate impede o crédito", async () => {
    h.ler("onboarding_progress", { data: progresso({ completed_steps: ["welcome"] }), error: null }, { error: { message: "x" } });

    await expect(onboardingService.claimReward("u1", "welcome")).resolves.toBe(false);
    expect(h.state.rpc).toHaveLength(0);
  });

  it("resgate bem-sucedido não registra erro", async () => {
    h.ler("onboarding_progress", { data: progresso({ completed_steps: ["welcome"] }), error: null }, { error: null });

    await onboardingService.claimReward("u1", "welcome");

    expect(h.state.logs).toHaveLength(0);
  });
});

describe("onboardingService.skipOnboarding", () => {
  it("carimba a conclusão", async () => {
    h.ler("onboarding_progress", { error: null });

    const r = await onboardingService.skipOnboarding("u1");

    expect(r).toBe(true);
    expect(Number.isNaN(Date.parse(h.ops("onboarding_progress", "update")[0].args[0].completed_at))).toBe(false);
  });

  it("erro devolve false e registra", async () => {
    h.ler("onboarding_progress", { error: { message: "x" } });

    await expect(onboardingService.skipOnboarding("u1")).resolves.toBe(false);
    expect(h.state.logs[0][0]).toBe("skipOnboarding");
  });
});

describe("helpers puros", () => {
  it("onboarding concluído só com completed_at preenchido", () => {
    expect(onboardingService.isOnboardingComplete(null)).toBe(false);
    expect(onboardingService.isOnboardingComplete(undefined)).toBe(false);
    expect(onboardingService.isOnboardingComplete(progresso() as any)).toBe(false);
    expect(onboardingService.isOnboardingComplete(progresso({ completed_at: "2026-01-02T00:00:00Z" }) as any)).toBe(true);
  });

  it("percentual arredonda proporcionalmente", () => {
    expect(onboardingService.getCompletionPercentage(null)).toBe(0);
    expect(onboardingService.getCompletionPercentage(progresso() as any)).toBe(0);
    expect(onboardingService.getCompletionPercentage(progresso({ completed_steps: ONBOARDING_STEPS.slice(0, 5).map((s) => s.id) }) as any)).toBe(45);
    expect(onboardingService.getCompletionPercentage(progresso({ completed_steps: ONBOARDING_STEPS.map((s) => s.id) }) as any)).toBe(100);
  });
});
