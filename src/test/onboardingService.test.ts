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
    rpcFn: (nome: string, args: any) => {
      state.rpc.push({ nome, args });
      const f = state.filas.get("rpc");
      if (f && f.length > 0) return Promise.resolve(f.shift());
      return Promise.resolve({ data: { success: true }, error: null });
    },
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
    h.ler("rpc", { data: { success: true, progress: progresso() }, error: null });

    const r = await onboardingService.initProgress("u1");

    expect(h.state.rpc.map((c: any) => c.nome)).toEqual(["init_onboarding_progress"]);
    expect(r?.user_id).toBe("u1");
  });

  it("inicialização é idempotente: devolve o progresso existente", async () => {
    h.ler("rpc", { data: { success: true, progress: progresso({ completed_steps: ["welcome"] }) }, error: null });

    const r = await onboardingService.initProgress("u1");

    expect(r?.completed_steps).toEqual(["welcome"]);
  });

  it("erro ao inicializar devolve null e registra", async () => {
    h.ler("rpc", { error: { message: "duplicado" } });

    await expect(onboardingService.initProgress("u1")).resolves.toBeNull();
    expect(h.state.logs[0][0]).toBe("initProgress");
  });

  it("completa um passo pela RPC, sem escrever direto", async () => {
    h.ler("rpc", { data: { success: true }, error: null });

    const r = await onboardingService.completeStep("u1", "welcome");

    expect(r).toBe(true);
    expect(h.state.rpc).toEqual([{ nome: "complete_onboarding_step", args: { p_step_id: "welcome" } }]);
    expect(h.ops("onboarding_progress", "update")).toHaveLength(0);
  });

  it("passo repetido continua aceito (o banco não duplica)", async () => {
    h.ler("rpc", { data: { success: true }, error: null });

    await expect(onboardingService.completeStep("u1", "welcome")).resolves.toBe(true);
  });

  it("passo fora do catálogo é recusado pelo banco", async () => {
    h.ler("rpc", { data: { success: false, reason: "step_not_found" }, error: null });

    await expect(onboardingService.completeStep("u1", "inexistente")).resolves.toBe(false);
    expect(h.state.logs).toHaveLength(0);
  });

  it("passo pendente é recusado pelo banco", async () => {
    h.ler("rpc", { data: { success: false, reason: "step_out_of_order" }, error: null });

    await expect(onboardingService.completeStep("u1", "welcome")).resolves.toBe(false);
  });

  it("erro ao gravar devolve false e registra", async () => {
    h.ler("rpc", { error: { message: "x" } });

    await expect(onboardingService.completeStep("u1", "welcome")).resolves.toBe(false);
    expect(h.state.logs[0][0]).toBe("completeStep");
  });
});

describe("onboardingService.claimReward", () => {
  it("delega o resgate e o crédito à RPC", async () => {
    h.ler("rpc", { data: { success: true, xp: 30, coins: 10 }, error: null });

    const r = await onboardingService.claimReward("u1", "welcome");

    expect(r).toBe(true);
    expect(h.state.rpc).toEqual([{ nome: "claim_onboarding_step_reward", args: { p_step_id: "welcome" } }]);
  });

  it("recusa recompensa já resgatada", async () => {
    h.ler("rpc", { data: { success: false, reason: "already_claimed" }, error: null });

    await expect(onboardingService.claimReward("u1", "welcome")).resolves.toBe(false);
  });

  it("recusa passo ainda não concluído", async () => {
    h.ler("rpc", { data: { success: false, reason: "step_not_completed" }, error: null });

    await expect(onboardingService.claimReward("u1", "welcome")).resolves.toBe(false);
  });

  it("recusa passo inexistente", async () => {
    h.ler("rpc", { data: { success: false, reason: "step_not_found" }, error: null });

    await expect(onboardingService.claimReward("u1", "inexistente")).resolves.toBe(false);
  });

  it("erro no resgate devolve false e registra", async () => {
    h.ler("rpc", { error: { message: "x" } });

    await expect(onboardingService.claimReward("u1", "welcome")).resolves.toBe(false);
    expect(h.state.logs[0][0]).toBe("claimReward");
  });

  it("resgate bem-sucedido não registra erro", async () => {
    h.ler("rpc", { data: { success: true }, error: null });

    await onboardingService.claimReward("u1", "welcome");

    expect(h.state.logs).toHaveLength(0);
  });
});

describe("onboardingService.skipOnboarding", () => {
  it("carimba a conclusão", async () => {
    h.ler("rpc", { data: { success: true }, error: null });

    const r = await onboardingService.skipOnboarding("u1");

    expect(r).toBe(true);
    expect(h.state.rpc).toEqual([{ nome: "skip_onboarding", args: undefined }]);
    expect(h.ops("onboarding_progress", "update")).toHaveLength(0);
  });

  it("erro devolve false e registra", async () => {
    h.ler("rpc", { error: { message: "x" } });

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
