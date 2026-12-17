import { beforeEach, describe, expect, it, vi } from "vitest";
import { securityService } from "@/services/securityService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (tabela: string) => {
    const f = state.filas.get(tabela);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err) };
    for (const op of ["select", "eq", "order", "insert", "update", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
});

describe("securityService — IPs bloqueados", () => {
  it("getBlockedIPs ordena do mais recente", async () => {
    db.ler("blocked_ips", { data: [{ id: "b1" }], error: null });

    const r = await securityService.getBlockedIPs();

    expect(r).toHaveLength(1);
    expect(db.tabela("blocked_ips").find((c: any) => c.op === "order").args).toEqual(["blocked_at", { ascending: false }]);
  });

  it("getBlockedIPs devolve [] sem dado e propaga erro", async () => {
    db.ler("blocked_ips", { data: null, error: null });
    await expect(securityService.getBlockedIPs()).resolves.toEqual([]);

    db.ler("blocked_ips", { data: null, error: new Error("rls") });
    await expect(securityService.getBlockedIPs()).rejects.toThrow("rls");
  });

  it("blockIP insere os campos informados", async () => {
    db.ler("blocked_ips", { data: null, error: null });

    await securityService.blockIP({ ip_address: "1.2.3.4", reason: "abuso" });

    expect(db.tabela("blocked_ips").find((c: any) => c.op === "insert").args[0])
      .toEqual({ ip_address: "1.2.3.4", reason: "abuso" });
  });

  it("blockIP propaga erro de validação", async () => {
    db.ler("blocked_ips", { data: null, error: new Error("ip inválido") });
    await expect(securityService.blockIP({})).rejects.toThrow("ip inválido");
  });

  it("unblockIP exclui pelo id e propaga erro", async () => {
    db.ler("blocked_ips", { data: null, error: null });
    await expect(securityService.unblockIP("b1")).resolves.toBeUndefined();
    expect(db.tabela("blocked_ips").find((c: any) => c.op === "eq").args).toEqual(["id", "b1"]);

    db.ler("blocked_ips", { data: null, error: new Error("boom") });
    await expect(securityService.unblockIP("b1")).rejects.toThrow("boom");
  });
});

describe("securityService — regras de limite", () => {
  it("getRateLimitRules ordena por nome", async () => {
    db.ler("rate_limit_rules", { data: [{ id: "r1" }], error: null });

    const r = await securityService.getRateLimitRules();

    expect(r).toHaveLength(1);
    expect(db.tabela("rate_limit_rules").find((c: any) => c.op === "order").args).toEqual(["name"]);
  });

  it("getRateLimitRules devolve [] e propaga erro", async () => {
    db.ler("rate_limit_rules", { data: null, error: null });
    await expect(securityService.getRateLimitRules()).resolves.toEqual([]);

    db.ler("rate_limit_rules", { data: null, error: new Error("boom") });
    await expect(securityService.getRateLimitRules()).rejects.toThrow("boom");
  });

  it("saveRateLimitRule com id faz update sem repetir o id", async () => {
    db.ler("rate_limit_rules", { data: null, error: null });

    await securityService.saveRateLimitRule({ id: "r1", name: "Login", requests_per_minute: 5 });

    const c = db.tabela("rate_limit_rules");
    expect(c.find((x: any) => x.op === "update").args[0]).toEqual({ name: "Login", requests_per_minute: 5 });
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["id", "r1"]);
    expect(c.some((x: any) => x.op === "insert")).toBe(false);
  });

  it("saveRateLimitRule sem id faz insert", async () => {
    db.ler("rate_limit_rules", { data: null, error: null });

    await securityService.saveRateLimitRule({ name: "Novo" });

    const c = db.tabela("rate_limit_rules");
    expect(c.find((x: any) => x.op === "insert").args[0]).toEqual({ name: "Novo" });
    expect(c.some((x: any) => x.op === "update")).toBe(false);
  });

  it("saveRateLimitRule propaga erro nos dois caminhos", async () => {
    db.ler("rate_limit_rules", { data: null, error: new Error("conflito") });
    await expect(securityService.saveRateLimitRule({ id: "r1" })).rejects.toThrow("conflito");

    db.ler("rate_limit_rules", { data: null, error: new Error("nome duplicado") });
    await expect(securityService.saveRateLimitRule({})).rejects.toThrow("nome duplicado");
  });

  it("toggleRateLimitRule grava só o campo is_active", async () => {
    db.ler("rate_limit_rules", { data: null, error: null });

    await securityService.toggleRateLimitRule("r1", false);

    const c = db.tabela("rate_limit_rules");
    expect(c.find((x: any) => x.op === "update").args[0]).toEqual({ is_active: false });
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["id", "r1"]);
  });

  it("toggleRateLimitRule propaga erro", async () => {
    db.ler("rate_limit_rules", { data: null, error: new Error("boom") });
    await expect(securityService.toggleRateLimitRule("r1", true)).rejects.toThrow("boom");
  });

  it("deleteRateLimitRule exclui pelo id e propaga erro", async () => {
    db.ler("rate_limit_rules", { data: null, error: null });
    await expect(securityService.deleteRateLimitRule("r1")).resolves.toBeUndefined();
    expect(db.tabela("rate_limit_rules").find((c: any) => c.op === "eq").args).toEqual(["id", "r1"]);

    db.ler("rate_limit_rules", { data: null, error: new Error("fk") });
    await expect(securityService.deleteRateLimitRule("r1")).rejects.toThrow("fk");
  });
});
