import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pushSubscriptionService } from "@/services/pushSubscriptionService";

const db = vi.hoisted(() => {
  const state: any = {
    filas: new Map<string, any[]>(),
    calls: [] as any[],
    rpcFilas: new Map<string, any[]>(),
    user: { id: "u1" } as any,
  };
  const responder = (chave: string) => {
    const fila = state.filas.get(chave);
    if (fila && fila.length > 0) return fila.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "order", "limit", "insert", "update", "upsert", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = async () => responder(tabela);
    b.single = async () => responder(tabela);
    b.then = (ok: any, err: any) => Promise.resolve(responder(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args] });
      const fila = state.rpcFilas.get(nome);
      return Promise.resolve(fila && fila.length ? fila.shift() : { data: null, error: null });
    },
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    lerRpc: (n: string, ...rs: any[]) => state.rpcFilas.set(n, rs),
  };
});

const edge = vi.hoisted(() => {
  const invokeEdgeSafe: any = vi.fn(async (..._a: any[]) => ({ data: null, error: null }));
  return { invokeEdgeSafe };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc, auth: db.auth } }));
vi.mock("@/lib/requestId", () => ({ invokeEdgeSafe: edge.invokeEdgeSafe }));
vi.mock("@/lib/deviceFingerprint", () => ({ getDeviceFingerprint: () => "fp-1" }));
vi.mock("@/lib/deviceLabel", () => ({
  normalizeDeviceLabel: (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 60) : null),
}));
vi.mock("@/lib/pushDevices", () => ({
  buildRevocationNotice: vi.fn((e: any) => (e?.id ? {
    type: "device_revoked",
    title: "Dispositivo desconectado",
    message: `"${e.label}" foi desconectado`,
    data: { device_label: e.label },
  } : null)),
  buildRevocationBroadcast: vi.fn((e: any) => (e?.id ? {
    exclude_subscription_id: e.isCurrent ? "s1" : null,
    title: "Dispositivo desconectado",
    message: `${e.label} saiu`,
    url: "/perfil",
    data: { device_label: e.label },
  } : null)),
}));
vi.mock("@/services/loggingService", () => ({ logger: { error: vi.fn(), warn: vi.fn() } }));

const fakeSub = (over: any = {}) => ({
  endpoint: "https://push/abc",
  toJSON: () => ({ endpoint: "https://push/abc", keys: { p256dh: "k1", auth: "a1" } }),
  unsubscribe: vi.fn(async () => true),
  ...over,
});

let registration: any;
let sw: any;

function instalarServiceWorker(opts: { sub?: any; perm?: string } = {}) {
  const sub = opts.sub === undefined ? fakeSub() : opts.sub;
  registration = {
    pushManager: {
      getSubscription: vi.fn(async () => sub),
      subscribe: vi.fn(async () => fakeSub()),
    },
  };
  sw = {
    ready: Promise.resolve(registration),
    getRegistration: vi.fn(async () => registration),
  };
  Object.defineProperty(navigator, "serviceWorker", { value: sw, configurable: true });
  Object.defineProperty(window, "PushManager", { value: class {}, configurable: true });
  Object.defineProperty(window, "Notification", {
    value: { requestPermission: vi.fn(async () => opts.perm ?? "granted") },
    configurable: true,
  });
  return { sub };
}

beforeEach(() => {
  db.state.filas.clear();
  db.state.rpcFilas.clear();
  db.state.calls.length = 0;
  db.state.user = { id: "u1" };
  edge.invokeEdgeSafe.mockReset();
  edge.invokeEdgeSafe.mockResolvedValue({ data: null, error: null });
});

afterEach(() => {
  // @ts-expect-error limpeza do ambiente de teste
  delete navigator.serviceWorker;
  // @ts-expect-error limpeza do ambiente de teste
  delete window.PushManager;
});

describe("pushSubscriptionService — suporte", () => {
  it("isSupported falso sem service worker", () => {
    expect(pushSubscriptionService.isSupported()).toBe(false);
  });

  it("isSupported falso quando a página roda dentro de iframe", () => {
    instalarServiceWorker();
    const original = Object.getOwnPropertyDescriptor(window, "self");
    Object.defineProperty(window, "self", { value: {}, configurable: true });
    expect(pushSubscriptionService.isSupported()).toBe(false);
    if (original) Object.defineProperty(window, "self", original);
  });

  it("isSupported verdadeiro no domínio normal", () => {
    instalarServiceWorker();
    expect(pushSubscriptionService.isSupported()).toBe(true);
  });
});

describe("pushSubscriptionService — chave pública", () => {
  it("getPublicKey devolve null quando a edge falha", async () => {
    edge.invokeEdgeSafe.mockResolvedValue({ data: null, error: new Error("off") });
    await expect(pushSubscriptionService.getPublicKey()).resolves.toBeNull();
  });

  it("getPublicKey devolve null quando a edge explode", async () => {
    edge.invokeEdgeSafe.mockRejectedValue(new Error("rede"));
    await expect(pushSubscriptionService.getPublicKey()).resolves.toBeNull();
  });

  it("getPublicKey devolve a chave", async () => {
    edge.invokeEdgeSafe.mockResolvedValue({ data: { publicKey: "BChave" }, error: null });
    await expect(pushSubscriptionService.getPublicKey()).resolves.toBe("BChave");
  });
});

describe("pushSubscriptionService — subscribe", () => {
  it("recusa quando o navegador não suporta", async () => {
    await expect(pushSubscriptionService.subscribe()).resolves.toEqual({ ok: false, reason: "unsupported" });
  });

  it("recusa quando a permissão é negada", async () => {
    instalarServiceWorker({ perm: "denied" });
    await expect(pushSubscriptionService.subscribe()).resolves.toEqual({ ok: false, reason: "permission_denied" });
  });

  it("recusa quando não há chave VAPID", async () => {
    instalarServiceWorker();
    edge.invokeEdgeSafe.mockResolvedValue({ data: { publicKey: null }, error: null });
    await expect(pushSubscriptionService.subscribe()).resolves.toEqual({ ok: false, reason: "vapid_not_configured" });
  });

  it("recusa inscrição sem as chaves de criptografia", async () => {
    instalarServiceWorker();
    edge.invokeEdgeSafe.mockResolvedValue({ data: { publicKey: "BChave" }, error: null });
    registration.pushManager.getSubscription.mockResolvedValue(fakeSub({ toJSON: () => ({ endpoint: "https://x", keys: {} }) }));
    await expect(pushSubscriptionService.subscribe()).resolves.toEqual({ ok: false, reason: "invalid_subscription" });
  });

  it("recusa quando não há usuário logado", async () => {
    instalarServiceWorker();
    db.state.user = null;
    edge.invokeEdgeSafe.mockResolvedValue({ data: { publicKey: "BChave" }, error: null });
    await expect(pushSubscriptionService.subscribe()).resolves.toEqual({ ok: false, reason: "not_authenticated" });
  });

  it("grava a inscrição nova e registra evento 'subscribed'", async () => {
    instalarServiceWorker();
    edge.invokeEdgeSafe.mockResolvedValue({ data: { publicKey: "BChave" }, error: null });
    db.ler("push_subscriptions", { data: null, error: null }, { data: null, error: null });
    db.ler("push_sync_events", { data: null, error: null });

    const r = await pushSubscriptionService.subscribe("Meu notebook");

    expect(r).toEqual({ ok: true });
    const up = db.state.calls.find((c: any) => c.op === "upsert");
    expect(up.args[0]).toMatchObject({
      user_id: "u1", endpoint: "https://push/abc", p256dh: "k1", auth: "a1",
      device_label: "Meu notebook", device_fingerprint: "fp-1", disabled_at: null,
    });
    expect(up.args[1]).toEqual({ onConflict: "user_id,endpoint" });

    const ev = db.state.calls.find((c: any) => c.tabela === "push_sync_events" && c.op === "insert");
    expect(ev.args[0].event).toBe("subscribed");
  });

  it("preserva o apelido salvo quando a renovação não traz outro", async () => {
    instalarServiceWorker();
    edge.invokeEdgeSafe.mockResolvedValue({ data: { publicKey: "BChave" }, error: null });
    db.ler("push_subscriptions", { data: { id: "s1", device_label: "Notebook antigo" }, error: null }, { data: null, error: null });
    db.ler("push_sync_events", { data: null, error: null });

    await pushSubscriptionService.subscribe();

    expect(db.state.calls.find((c: any) => c.op === "upsert").args[0].device_label).toBe("Notebook antigo");
    const ev = db.state.calls.find((c: any) => c.tabela === "push_sync_events" && c.op === "insert");
    expect(ev.args[0].event).toBe("refreshed");
  });

  it("registra falha de persistência", async () => {
    instalarServiceWorker();
    edge.invokeEdgeSafe.mockResolvedValue({ data: { publicKey: "BChave" }, error: null });
    db.ler("push_subscriptions",
      { data: null, error: null },
      { data: null, error: new Error("rls") });
    db.ler("push_sync_events", { data: null, error: null });

    const r = await pushSubscriptionService.subscribe();

    expect(r).toEqual({ ok: false, reason: "persist_failed" });
    const ev = db.state.calls.find((c: any) => c.tabela === "push_sync_events" && c.op === "insert");
    expect(ev.args[0].event).toBe("failed");
  });

  it("cria inscrição nova quando o navegador ainda não tem", async () => {
    const { } = instalarServiceWorker({ sub: null });
    edge.invokeEdgeSafe.mockResolvedValue({ data: { publicKey: "BChave" }, error: null });
    db.ler("push_subscriptions", { data: null, error: null }, { data: null, error: null });
    db.ler("push_sync_events", { data: null, error: null });

    const r = await pushSubscriptionService.subscribe();

    expect(r.ok).toBe(true);
    expect(registration.pushManager.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }));
  });
});

describe("pushSubscriptionService — dispositivo atual", () => {
  it("getCurrentDevice devolve null sem suporte", async () => {
    await expect(pushSubscriptionService.getCurrentDevice()).resolves.toBeNull();
  });

  it("getCurrentDevice devolve null sem inscrição no navegador", async () => {
    instalarServiceWorker({ sub: null });
    await expect(pushSubscriptionService.getCurrentDevice()).resolves.toBeNull();
  });

  it("getCurrentDevice devolve null sem usuário", async () => {
    instalarServiceWorker();
    db.state.user = null;
    await expect(pushSubscriptionService.getCurrentDevice()).resolves.toBeNull();
  });

  it("getCurrentDevice devolve a linha do servidor", async () => {
    instalarServiceWorker();
    db.ler("push_subscriptions", { data: { id: "s1", endpoint: "https://push/abc" }, error: null });

    await expect(pushSubscriptionService.getCurrentDevice()).resolves.toMatchObject({ id: "s1" });
  });

  it("getCurrentEndpoint devolve o endpoint atual", async () => {
    instalarServiceWorker();
    await expect(pushSubscriptionService.getCurrentEndpoint()).resolves.toBe("https://push/abc");
  });

  it("getCurrentEndpoint devolve null quando a leitura falha", async () => {
    instalarServiceWorker();
    sw.getRegistration.mockRejectedValue(new Error("sw quebrado"));
    await expect(pushSubscriptionService.getCurrentEndpoint()).resolves.toBeNull();
  });
});

describe("pushSubscriptionService — renomear", () => {
  it("recusa sem usuário", async () => {
    instalarServiceWorker();
    db.state.user = null;
    await expect(pushSubscriptionService.renameCurrentDevice("X"))
      .resolves.toEqual({ ok: false, label: null, reason: "not_authenticated" });
  });

  it("recusa sem inscrição neste navegador", async () => {
    instalarServiceWorker({ sub: null });
    await expect(pushSubscriptionService.renameCurrentDevice("X"))
      .resolves.toEqual({ ok: false, label: null, reason: "no_subscription" });
  });

  it("renomeia e registra evento", async () => {
    instalarServiceWorker();
    db.ler("push_subscriptions",
      { data: { id: "s1", endpoint: "https://push/abc" }, error: null },
      { data: null, error: null });
    db.ler("push_sync_events", { data: null, error: null });

    await expect(pushSubscriptionService.renameCurrentDevice("  Notebook  "))
      .resolves.toEqual({ ok: true, label: "Notebook" });

    const upd = db.state.calls.find((c: any) => c.op === "update" && c.tabela === "push_subscriptions");
    expect(upd.args[0]).toEqual({ device_label: "Notebook" });
    expect(db.state.calls.find((c: any) => c.tabela === "push_sync_events" && c.op === "insert").args[0].event)
      .toBe("renamed");
  });

  it("devolve persist_failed quando a atualização falha", async () => {
    instalarServiceWorker();
    db.ler("push_subscriptions",
      { data: { id: "s1", endpoint: "https://push/abc" }, error: null },
      { data: null, error: new Error("rls") });

    await expect(pushSubscriptionService.renameCurrentDevice("X"))
      .resolves.toEqual({ ok: false, label: null, reason: "persist_failed" });
  });
});

describe("pushSubscriptionService — histórico e lista", () => {
  it("listSyncEvents sem usuário devolve []", async () => {
    db.state.user = null;
    await expect(pushSubscriptionService.listSyncEvents()).resolves.toEqual([]);
  });

  it("listSyncEvents respeita o limite e ordena", async () => {
    db.ler("push_sync_events", { data: null, error: null });

    await expect(pushSubscriptionService.listSyncEvents(5)).resolves.toEqual([]);
    expect(db.state.calls.find((c: any) => c.op === "limit").args[0]).toBe(5);
    expect(db.state.calls.find((c: any) => c.op === "order").args).toEqual(["created_at", { ascending: false }]);
  });

  it("listDevices mapeia a RPC de aparelhos", async () => {
    db.lerRpc("get_account_devices", {
      data: [{ device_key: "k1", endpoint: null, fingerprint: "fp-1", push_active: false }],
      error: null,
    });

    const r = await pushSubscriptionService.listDevices();

    expect(r[0]).toMatchObject({ id: "k1", endpoint: "", device_fingerprint: "fp-1", push_active: false });
  });

  it("listDevices devolve [] quando a RPC falha", async () => {
    db.lerRpc("get_account_devices", { data: null, error: new Error("rpc") });
    await expect(pushSubscriptionService.listDevices()).resolves.toEqual([]);
  });
});

describe("pushSubscriptionService — revogar", () => {
  it("usa revoke_push_device quando há inscrição", async () => {
    instalarServiceWorker();
    db.lerRpc("revoke_push_device", { data: [{ revoked: true }], error: null });
    db.ler("notifications", { data: null, error: null });
    db.ler("push_sync_events", { data: null, error: null });

    const r = await pushSubscriptionService.revokeDevice("s1", { label: "Note", fingerprint: "fp-1", deviceKey: "k1" });

    expect(r).toEqual({ ok: true, alreadyRevoked: false });
  });

  it("usa revoke_device_by_fingerprint sem inscrição", async () => {
    instalarServiceWorker();
    db.lerRpc("revoke_device_by_fingerprint", { data: [{ revoked: true }], error: null });
    db.ler("notifications", { data: null, error: null });
    db.ler("push_sync_events", { data: null, error: null });

    await pushSubscriptionService.revokeDevice(null, { fingerprint: "fp-9", deviceKey: "k9", label: "Tablet" });

    const rpc = db.state.calls.find((c: any) => c.op === "rpc");
    expect(rpc.args).toEqual(["revoke_device_by_fingerprint", { p_fingerprint: "fp-9", p_reason: "revoked_by_user" }]);
  });

  it("não repete o aviso quando nada mudou", async () => {
    instalarServiceWorker();
    db.lerRpc("revoke_push_device", { data: [{ revoked: false }], error: null });

    const r = await pushSubscriptionService.revokeDevice("s1", { label: "Note" });

    expect(r.alreadyRevoked).toBe(true);
    expect(db.state.calls.some((c: any) => c.tabela === "notifications")).toBe(false);
  });

  it("traduz device_not_found e not_authenticated", async () => {
    instalarServiceWorker();
    db.lerRpc("revoke_push_device", { data: null, error: { message: "device_not_found" } });
    await expect(pushSubscriptionService.revokeDevice("s1")).resolves.toEqual({ ok: false, reason: "not_found" });

    db.lerRpc("revoke_push_device", { data: null, error: { message: "not_authenticated" } });
    await expect(pushSubscriptionService.revokeDevice("s1")).resolves.toEqual({ ok: false, reason: "not_authenticated" });

    db.lerRpc("revoke_push_device", { data: null, error: { message: "outra coisa" } });
    await expect(pushSubscriptionService.revokeDevice("s1")).resolves.toEqual({ ok: false, reason: "revoke_failed" });
  });

  it("cancela a inscrição local quando é o aparelho atual", async () => {
    const { sub } = instalarServiceWorker();
    db.lerRpc("revoke_push_device", { data: [{ revoked: true }], error: null });
    db.ler("notifications", { data: null, error: null });
    db.ler("push_sync_events", { data: null, error: null });

    await pushSubscriptionService.revokeDevice("s1", { isCurrent: true, label: "Note" });

    expect(sub.unsubscribe).toHaveBeenCalled();
  });

  it("notifyRevocation envia push aos outros aparelhos", async () => {
    instalarServiceWorker();
    db.ler("notifications", { data: null, error: null });
    db.ler("push_sync_events", { data: null, error: null });
    edge.invokeEdgeSafe.mockResolvedValue({ data: null, error: null });

    await pushSubscriptionService.notifyRevocation({ id: "s1", label: "Note", isCurrent: true });

    expect(edge.invokeEdgeSafe).toHaveBeenCalledWith("push-device-revoked", expect.objectContaining({
      body: expect.objectContaining({ exclude_subscription_id: "s1" }),
    }));
    const notif = db.state.calls.find((c: any) => c.tabela === "notifications" && c.op === "insert");
    expect(notif.args[0].type).toBe("device_revoked");
  });

  it("notifyRevocation ignora entrada inválida", async () => {
    instalarServiceWorker();
    await pushSubscriptionService.notifyRevocation({ id: "", label: "X", isCurrent: false });
    expect(db.state.calls.some((c: any) => c.tabela === "notifications")).toBe(false);
  });

  it("notifyRevocation não desfaz a revogação quando a notificação falha", async () => {
    instalarServiceWorker();
    db.ler("notifications", { data: null, error: new Error("rls") });

    await expect(pushSubscriptionService.notifyRevocation({ id: "s1", label: "Note", isCurrent: false }))
      .resolves.toBeUndefined();
  });
});

describe("pushSubscriptionService — unsubscribe", () => {
  it("devolve false sem service worker", async () => {
    await expect(pushSubscriptionService.unsubscribe()).resolves.toBe(false);
  });

  it("desativa a inscrição e registra o evento", async () => {
    const { sub } = instalarServiceWorker();
    db.ler("push_subscriptions", { data: { device_label: "Notebook" }, error: null }, { data: null, error: null });
    db.ler("push_sync_events", { data: null, error: null });

    await expect(pushSubscriptionService.unsubscribe()).resolves.toBe(true);

    expect(sub.unsubscribe).toHaveBeenCalled();
    const upd = db.state.calls.find((c: any) => c.op === "update");
    expect(upd.args[0]).toMatchObject({ disabled_reason: "disabled_by_user" });
    const eqs = db.state.calls.filter((c: any) => c.op === "eq").map((c: any) => c.args);
    expect(eqs).toContainEqual(["user_id", "u1"]);
    const ev = db.state.calls.find((c: any) => c.tabela === "push_sync_events" && c.op === "insert");
    expect(ev.args[0]).toMatchObject({ event: "disabled", device_label: "Notebook" });
  });

  it("devolve true mesmo sem inscrição ativa", async () => {
    instalarServiceWorker({ sub: null });
    await expect(pushSubscriptionService.unsubscribe()).resolves.toBe(true);
    expect(db.state.calls).toHaveLength(0);
  });

  it("devolve false quando algo explode", async () => {
    instalarServiceWorker();
    sw.getRegistration.mockRejectedValue(new Error("sw"));
    await expect(pushSubscriptionService.unsubscribe()).resolves.toBe(false);
  });
});

describe("pushSubscriptionService — isSubscribed", () => {
  it("falso sem suporte", async () => {
    await expect(pushSubscriptionService.isSubscribed()).resolves.toBe(false);
  });

  it("verdadeiro com inscrição", async () => {
    instalarServiceWorker();
    await expect(pushSubscriptionService.isSubscribed()).resolves.toBe(true);
  });

  it("falso sem inscrição", async () => {
    instalarServiceWorker({ sub: null });
    await expect(pushSubscriptionService.isSubscribed()).resolves.toBe(false);
  });
});
