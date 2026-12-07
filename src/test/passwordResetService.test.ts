import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { user: { id: "u1" }, rows: new Map(), count: 0, rpc: new Map(), rpcArgs: [], rpcError: null };
  const builder = (table: string) => {
    const b: any = {
      select(_c?: string, opts?: any) { b.__opts = opts; return b; },
      eq() { return b; },
      gt() { return b; },
      order() { return b; },
      limit() { return b; },
      then(onFulfilled: any) {
        if (b.__opts?.head) return Promise.resolve({ data: null, count: state.count, error: null }).then(onFulfilled);
        return Promise.resolve({ data: state.rows.get(table) ?? [], count: null, error: null }).then(onFulfilled);
      },
    };
    return b;
  };
  return { state, builder };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => h.builder(t),
    auth: { getUser: () => Promise.resolve({ data: { user: h.state.user }, error: null }) },
    rpc: (n: string, args: unknown) => {
      h.state.rpcArgs.push({ n, args });
      return Promise.resolve({ data: h.state.rpc.get(n) ?? null, error: h.state.rpcError });
    },
  },
}));

describe("passwordResetService", () => {
  let svc: typeof import("@/services/passwordResetService").passwordResetService;
  beforeEach(async () => {
    h.state.user = { id: "u1" };
    h.state.rows.clear();
    h.state.count = 0;
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.rpcError = null;
    svc = (await import("@/services/passwordResetService")).passwordResetService;
  });

  it("pede a redefinição em nome do usuário logado", async () => {
    h.state.rpc.set("request_password_reset", "token-abc");

    await expect(svc.requestPasswordReset()).resolves.toBe("token-abc");
    expect(h.state.rpcArgs[0]).toEqual({ n: "request_password_reset", args: { p_user_id: "u1" } });
  });

  it("sem sessão não chama o banco", async () => {
    h.state.user = null;

    await expect(svc.requestPasswordReset()).rejects.toThrow(/autenticado/i);
    expect(h.state.rpcArgs).toHaveLength(0);
  });

  it("recusa do banco propaga", async () => {
    h.state.rpcError = { message: "já existe pedido" };
    await expect(svc.requestPasswordReset()).rejects.toBeTruthy();
  });

  it("aprova e devolve o token de redefinição", async () => {
    h.state.rpc.set("approve_password_reset", { success: true, reset_token: "t1" });

    const r = await svc.approveRequest("r1", "ok");

    expect(r).toEqual({ success: true, reset_token: "t1" });
    expect(h.state.rpcArgs[0].args).toEqual({ p_request_id: "r1", p_notes: "ok" });
  });

  it("envia observação vazia como ausente ao aprovar", async () => {
    h.state.rpc.set("approve_password_reset", { success: true });

    await svc.approveRequest("r1");

    expect(h.state.rpcArgs[0].args.p_notes).toBeUndefined();
  });

  it("rejeita e devolve o motivo do banco", async () => {
    h.state.rpc.set("reject_password_reset", { success: false, error: "pedido expirado" });

    await expect(svc.rejectRequest("r2")).resolves.toEqual({ success: false, error: "pedido expirado" });
    expect(h.state.rpcArgs[0].n).toBe("reject_password_reset");
  });

  it("sem sessão não tem pedido pendente", async () => {
    h.state.user = null;
    await expect(svc.hasPendingRequest()).resolves.toBe(false);
  });

  it("detecta pedido pendente", async () => {
    h.state.rows.set("password_reset_requests", [{ id: "r1" }]);
    await expect(svc.hasPendingRequest()).resolves.toBe(true);
  });

  it("sem pedidos pendentes devolve false", async () => {
    await expect(svc.hasPendingRequest()).resolves.toBe(false);
  });

  it("contagem do selo usa a contagem exata do banco", async () => {
    h.state.count = 4;
    await expect(svc.getPendingCount()).resolves.toBe(4);
  });

  it("contagem nula vira 0", async () => {
    h.state.count = null;
    await expect(svc.getPendingCount()).resolves.toBe(0);
  });
});
