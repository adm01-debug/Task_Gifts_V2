import { beforeEach, describe, expect, it, vi } from "vitest";
import { reviewKey, wagerIntegrityReviewService } from "@/services/wagerIntegrityReviewService";

const h = vi.hoisted(() => {
  const state: any = { user: { id: "adm1" } as any, filas: new Map<string, any[]>(), calls: [] as any[], logs: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "order", "upsert"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    getUser: () => Promise.resolve({ data: { user: state.user } }),
    log: (...a: any[]) => state.logs.push(a),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from, auth: { getUser: h.getUser } } }));
vi.mock("@/services/loggingService", () => ({
  logger: { error: (...a: any[]) => h.log(...a), apiError: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

const linha = (over: any = {}) => ({
  id: "r1", target_user_id: "u1", anomaly_code: "accuracy_outlier", window_days: 30,
  status: "investigating", notes: null, metric: 91.5, updated_at: "2026-01-02T00:00:00Z", ...over,
});

beforeEach(() => {
  h.state.user = { id: "adm1" };
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.logs.length = 0;
});

describe("reviewKey", () => {
  it("monta a chave estável da anomalia", () => {
    expect(reviewKey("u1", "net_drain", 7)).toBe("u1:net_drain:7");
  });

  it("não colide entre janelas diferentes", () => {
    expect(reviewKey("u1", "net_drain", 7)).not.toBe(reviewKey("u1", "net_drain", 90));
  });
});

describe("wagerIntegrityReviewService.list", () => {
  it("filtra pela janela e ordena pela atualização mais recente", async () => {
    h.ler("wager_integrity_reviews", { data: [linha()], error: null });

    await wagerIntegrityReviewService.list(30);

    const c = h.tabela("wager_integrity_reviews");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["window_days", 30]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["updated_at", { ascending: false }]);
  });

  it("devolve os campos convertidos para o formato do app", async () => {
    h.ler("wager_integrity_reviews", { data: [linha({ notes: "  revisar  ", metric: "88" })], error: null });

    const [r] = await wagerIntegrityReviewService.list(30);

    expect(r).toMatchObject({ id: "r1", targetUserId: "u1", anomalyCode: "accuracy_outlier", windowDays: 30, status: "investigating", notes: "revisar", metric: 88 });
  });

  it("descarta linhas sem id, sem alvo ou com código desconhecido", async () => {
    h.ler("wager_integrity_reviews", {
      data: [
        linha({ id: "" }),
        linha({ target_user_id: "" }),
        linha({ anomaly_code: "codigo_inventado" }),
        linha({ id: "ok" }),
      ],
      error: null,
    });

    const r = await wagerIntegrityReviewService.list(30);

    expect(r.map((x) => x.id)).toEqual(["ok"]);
  });

  it("normaliza janela desconhecida para 30 e status desconhecido para investigando", async () => {
    h.ler("wager_integrity_reviews", { data: [linha({ window_days: 999, status: "arquivado" })], error: null });

    const [r] = await wagerIntegrityReviewService.list(30);

    expect(r.windowDays).toBe(30);
    expect(r.status).toBe("investigating");
  });

  it("preserva as janelas válidas 7 e 90", async () => {
    h.ler("wager_integrity_reviews", { data: [linha({ id: "a", window_days: 7 }), linha({ id: "b", window_days: 90 })], error: null });

    const r = await wagerIntegrityReviewService.list(30);

    expect(r.map((x) => x.windowDays)).toEqual([7, 90]);
  });

  it("métrica inválida vira zero", async () => {
    h.ler("wager_integrity_reviews", { data: [linha({ metric: "nao-numero" })], error: null });

    const [r] = await wagerIntegrityReviewService.list(30);

    expect(r.metric).toBe(0);
  });

  it("notas vazias viram null", async () => {
    h.ler("wager_integrity_reviews", { data: [linha({ notes: "   " })], error: null });

    const [r] = await wagerIntegrityReviewService.list(30);

    expect(r.notes).toBeNull();
  });

  it("erro propaga com registro", async () => {
    h.ler("wager_integrity_reviews", { data: null, error: { message: "rls" } });

    await expect(wagerIntegrityReviewService.list(30)).rejects.toEqual({ message: "rls" });
    expect(h.state.logs[0][0]).toBe("wagerIntegrityReviewService.list");
  });
});

describe("wagerIntegrityReviewService.upsert", () => {
  it("exige sessão ativa", async () => {
    h.state.user = null;

    await expect(
      wagerIntegrityReviewService.upsert({ targetUserId: "u1", anomalyCode: "net_drain", windowDays: 30, status: "confirmed" }),
    ).rejects.toThrow("Sessão expirada. Entre novamente para registrar a apuração.");
  });

  it("grava via upsert com conflito pela chave lógica", async () => {
    h.ler("wager_integrity_reviews", { data: linha({ status: "confirmed" }), error: null });

    await wagerIntegrityReviewService.upsert({ targetUserId: "u1", anomalyCode: "accuracy_outlier", windowDays: 30, status: "confirmed" });

    const up = h.tabela("wager_integrity_reviews").find((x: any) => x.op === "upsert");
    expect(up.args[1]).toEqual({ onConflict: "target_user_id,anomaly_code,window_days" });
    expect(up.args[0]).toMatchObject({ target_user_id: "u1", anomaly_code: "accuracy_outlier", window_days: 30, status: "confirmed", reviewed_by: "adm1" });
  });

  it("registra o administrador que apurou", async () => {
    h.ler("wager_integrity_reviews", { data: linha(), error: null });

    await wagerIntegrityReviewService.upsert({ targetUserId: "u1", anomalyCode: "net_drain", windowDays: 30, status: "investigating" });

    expect(h.tabela("wager_integrity_reviews").find((x: any) => x.op === "upsert").args[0].reviewed_by).toBe("adm1");
  });

  it("apara e limita as notas em 2000 caracteres", async () => {
    h.ler("wager_integrity_reviews", { data: linha(), error: null });

    await wagerIntegrityReviewService.upsert({ targetUserId: "u1", anomalyCode: "net_drain", windowDays: 30, status: "confirmed", notes: "  " + "x".repeat(2500) + "  " });

    const payload = h.tabela("wager_integrity_reviews").find((x: any) => x.op === "upsert").args[0];
    expect(payload.notes).toHaveLength(2000);
  });

  it("notas só com espaços viram null", async () => {
    h.ler("wager_integrity_reviews", { data: linha(), error: null });

    await wagerIntegrityReviewService.upsert({ targetUserId: "u1", anomalyCode: "net_drain", windowDays: 30, status: "confirmed", notes: "   " });

    expect(h.tabela("wager_integrity_reviews").find((x: any) => x.op === "upsert").args[0].notes).toBeNull();
  });

  it("status inválido cai para investigando", async () => {
    h.ler("wager_integrity_reviews", { data: linha(), error: null });

    await wagerIntegrityReviewService.upsert({ targetUserId: "u1", anomalyCode: "net_drain", windowDays: 30, status: "arquivado" as any });

    expect(h.tabela("wager_integrity_reviews").find((x: any) => x.op === "upsert").args[0].status).toBe("investigating");
  });

  it("sem métrica grava zero", async () => {
    h.ler("wager_integrity_reviews", { data: linha(), error: null });

    await wagerIntegrityReviewService.upsert({ targetUserId: "u1", anomalyCode: "net_drain", windowDays: 30, status: "confirmed" });

    expect(h.tabela("wager_integrity_reviews").find((x: any) => x.op === "upsert").args[0].metric).toBe(0);
  });

  it("devolve a apuração salva", async () => {
    h.ler("wager_integrity_reviews", { data: linha({ id: "novo", metric: 12.5, status: "false_positive" }), error: null });

    const r = await wagerIntegrityReviewService.upsert({ targetUserId: "u1", anomalyCode: "net_drain", windowDays: 30, status: "false_positive", metric: 12.5 });

    expect(r).toMatchObject({ id: "novo", metric: 12.5, status: "false_positive" });
  });

  it("erro do banco propaga com registro", async () => {
    h.ler("wager_integrity_reviews", { data: null, error: { message: "sem permissão" } });

    await expect(
      wagerIntegrityReviewService.upsert({ targetUserId: "u1", anomalyCode: "net_drain", windowDays: 30, status: "confirmed" }),
    ).rejects.toEqual({ message: "sem permissão" });
    expect(h.state.logs[0][0]).toBe("wagerIntegrityReviewService.upsert");
  });

  it("sem retorno da gravação falha com mensagem clara", async () => {
    h.ler("wager_integrity_reviews", { data: null, error: null });

    await expect(
      wagerIntegrityReviewService.upsert({ targetUserId: "u1", anomalyCode: "net_drain", windowDays: 30, status: "confirmed" }),
    ).rejects.toThrow("Não foi possível registrar a apuração.");
  });
});
