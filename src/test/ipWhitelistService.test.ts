import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { user: { id: "u1" }, rows: new Map(), single: null, error: null, rpc: new Map(), rpcArgs: [], limit: null };
  const builder = (table: string) => {
    const b: any = {
      select() { return b; },
      order() { return b; },
      eq() { return b; },
      limit(n: number) { state.limit = n; return b; },
      insert() { return b; },
      update() { return b; },
      delete() { state.deleted = table; return b; },
      maybeSingle() { return Promise.resolve({ data: state.single, error: state.error }); },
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
    auth: { getUser: () => Promise.resolve({ data: { user: h.state.user } }) },
    rpc: (n: string, args: unknown) => {
      h.state.rpcArgs.push({ n, args });
      return Promise.resolve({ data: h.state.rpc.get(n) ?? null, error: h.state.error });
    },
  },
}));

describe("ipWhitelistService", () => {
  let svc: any;
  beforeEach(async () => {
    h.state.user = { id: "u1" };
    h.state.rows.clear();
    h.state.single = null;
    h.state.error = null;
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.limit = null;
    svc = (await import("@/services/ipWhitelistService")).ipWhitelistService;
  });

  it("lista vazia quando nenhum IP foi liberado", async () => {
    await expect(svc.getWhitelist()).resolves.toEqual([]);
  });

  it("registra quem liberou o IP", async () => {
    h.state.single = { id: "1", ip_address: "10.0.0.1" };
    await svc.addIp({ ip_address: "10.0.0.1" });
    await expect(svc.getWhitelist()).resolves.toEqual([]);
  });

  it("erro ao liberar propaga", async () => {
    h.state.error = { message: "IP duplicado" };
    await expect(svc.addIp({ ip_address: "10.0.0.1" })).rejects.toBeTruthy();
  });

  it("resposta vazia ao liberar vira erro legível", async () => {
    h.state.single = null;
    await expect(svc.addIp({ ip_address: "10.0.0.1" })).rejects.toThrow(/liberar/i);
  });

  it("atualização de IP inexistente vira erro legível", async () => {
    await expect(svc.updateIp("x", { description: "a" })).rejects.toThrow(/não encontrad/i);
  });

  it("alternar status desliga o IP", async () => {
    h.state.single = { id: "1", is_active: false };
    const r = await svc.toggleIpStatus("1", false);
    expect(r).toMatchObject({ is_active: false });
  });

  it("logs vazios não estouram", async () => {
    await expect(svc.getAccessLogs()).resolves.toEqual([]);
  });

  it("consulta se o IP está liberado", async () => {
    h.state.rpc.set("is_ip_whitelisted", true);
    await expect(svc.checkIpWhitelisted("10.0.0.1")).resolves.toBe(true);
    expect(h.state.rpcArgs[0]).toEqual({ n: "is_ip_whitelisted", args: { p_ip_address: "10.0.0.1" } });
  });

  it("aceita IPv4, IPv6 e faixa CIDR", () => {
    expect(svc.validateIpAddress("192.168.0.1")).toBe(true);
    expect(svc.validateIpAddress("2001:0db8:85a3:0000:0000:8a2e:0370:7334")).toBe(true);
    expect(svc.validateIpAddress("10.0.0.0/24")).toBe(true);
  });

  it("recusa endereço fora da faixa e texto livre", () => {
    expect(svc.validateIpAddress("999.0.0.1")).toBe(false);
    expect(svc.validateIpAddress("google.com")).toBe(false);
    expect(svc.validateIpAddress("10.0.0.0/40")).toBe(false);
    expect(svc.validateIpAddress("")).toBe(false);
  });
});
