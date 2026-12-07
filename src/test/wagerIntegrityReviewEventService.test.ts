import { beforeEach, describe, expect, it, vi } from "vitest";
import { wagerIntegrityReviewEventService } from "@/services/wagerIntegrityReviewEventService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], logs: { error: [] as any[], warn: [] as any[] } };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "in", "order", "limit"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    logError: (...a: any[]) => state.logs.error.push(a),
    logWarn: (...a: any[]) => state.logs.warn.push(a),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from } }));
vi.mock("@/services/loggingService", () => ({
  logger: {
    error: (...a: any[]) => h.logError(...a),
    warn: (...a: any[]) => h.logWarn(...a),
    info: vi.fn(),
    apiError: vi.fn(),
  },
}));

const linha = (over: any = {}) => ({
  id: "e1", target_user_id: "u1", anomaly_code: "volume_anomaly", window_days: 30,
  previous_status: null, new_status: "investigating", notes: null, changed_by: null,
  created_at: "2026-01-01T00:00:00Z", ...over,
});

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.logs.error.length = 0;
  h.state.logs.warn.length = 0;
});

describe("wagerIntegrityReviewEventService — leitura", () => {
  it("filtra a janela, ordena do mais recente e limita", async () => {
    h.ler("wager_integrity_review_events", { data: [linha()], error: null });

    const r = await wagerIntegrityReviewEventService.list(30);

    expect(r).toHaveLength(1);
    const c = h.tabela("wager_integrity_review_events");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["window_days", 30]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: false }]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([200]);
  });

  it.each([
    [0, 1],
    [-9, 1],
    [5000, 500],
    [33.9, 33],
  ])("limite %s vira %s", async (entrada, esperado) => {
    h.ler("wager_integrity_review_events", { data: [], error: null });

    await wagerIntegrityReviewEventService.list(30, entrada);

    expect(h.tabela("wager_integrity_review_events").find((x: any) => x.op === "limit").args).toEqual([esperado]);
  });

  it("normaliza a janela quando o banco devolve valor inesperado", async () => {
    h.ler("wager_integrity_review_events", {
      data: [linha({ window_days: 45 }), linha({ id: "e2", window_days: 90 }), linha({ id: "e3", window_days: 7 })],
      error: null,
    });

    const r = await wagerIntegrityReviewEventService.list(30);

    expect(r.map((e) => e.windowDays)).toEqual([30, 90, 7]);
  });

  it("descarta linhas sem id, sem alvo ou com status desconhecido", async () => {
    h.ler("wager_integrity_review_events", {
      data: [
        linha({ id: "" }),
        linha({ id: "e2", target_user_id: "" }),
        linha({ id: "e3", new_status: "aprovado_pelo_chefe" }),
        linha({ id: "e4" }),
      ],
      error: null,
    });

    const r = await wagerIntegrityReviewEventService.list(30);

    expect(r.map((e) => e.id)).toEqual(["e4"]);
  });

  it("status anterior inválido vira null", async () => {
    h.ler("wager_integrity_review_events", { data: [linha({ previous_status: "sumiu" })], error: null });

    const r = await wagerIntegrityReviewEventService.list(30);

    expect(r[0].previousStatus).toBeNull();
  });

  it("resolve o nome de cada autor em uma única consulta", async () => {
    h.ler("wager_integrity_review_events", {
      data: [
        linha({ id: "e1", changed_by: "u1" }),
        linha({ id: "e2", changed_by: "u1" }),
        linha({ id: "e3", changed_by: "u2" }),
      ],
      error: null,
    });
    h.ler("profiles_public", { data: [{ id: "u1", display_name: "Ana" }], error: null });

    const r = await wagerIntegrityReviewEventService.list(30);

    expect(h.tabela("profiles_public").find((c: any) => c.op === "in").args).toEqual(["id", ["u1", "u2"]]);
    expect(r.map((e) => e.changedByName)).toEqual(["Ana", "Ana", null]);
  });

  it("não consulta perfis sem autor identificado", async () => {
    h.ler("wager_integrity_review_events", { data: [linha()], error: null });

    const r = await wagerIntegrityReviewEventService.list(30);

    expect(r[0].changedByName).toBeNull();
    expect(h.tabela("profiles_public")).toHaveLength(0);
  });

  it("falha ao resolver nomes não invalida o histórico", async () => {
    h.ler("wager_integrity_review_events", { data: [linha({ changed_by: "u1" })], error: null });
    h.ler("profiles_public", { data: null, error: new Error("timeout") });

    const r = await wagerIntegrityReviewEventService.list(30);

    expect(r).toHaveLength(1);
    expect(r[0].changedByName).toBeNull();
    expect(h.state.logs.warn).toHaveLength(1);
  });

  it("notas vazias viram null e são aparadas", async () => {
    h.ler("wager_integrity_review_events", {
      data: [linha({ id: "e1", notes: "   " }), linha({ id: "e2", notes: "  revisado  " })],
      error: null,
    });

    const r = await wagerIntegrityReviewEventService.list(30);

    expect(r[0].notes).toBeNull();
    expect(r[1].notes).toBe("revisado");
  });

  it("falha de leitura propaga e registra o log", async () => {
    h.ler("wager_integrity_review_events", { data: null, error: { message: "sem permissão" } });

    await expect(wagerIntegrityReviewEventService.list(30)).rejects.toEqual({ message: "sem permissão" });
    expect(h.state.logs.error[0]).toEqual(["wagerIntegrityReviewEventService.list", "sem permissão"]);
  });

  it("sem histórico devolve []", async () => {
    h.ler("wager_integrity_review_events", { data: null, error: null });

    await expect(wagerIntegrityReviewEventService.list(7)).resolves.toEqual([]);
  });
});
