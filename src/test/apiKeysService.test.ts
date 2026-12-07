import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  listApiKeys,
  createApiKey,
  rotateApiSecret,
  setApiKeyActive,
  deleteApiKey,
  keysNeedingRotation,
  ROTATION_MAX_AGE_DAYS,
} from "@/services/apiKeysService";

const db = vi.hoisted(() => {
  const state: any = { resp: { data: null, error: null }, calls: [] as any[] };
  return {
    state,
    rpc: (nome: string, args?: any) => { state.calls.push({ nome, args }); return Promise.resolve(state.resp); },
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: db.rpc } }));

beforeEach(() => {
  db.state.calls.length = 0;
  db.state.resp = { data: null, error: null };
});

describe("apiKeysService — listagem", () => {
  it("normaliza permissions e converte números", async () => {
    db.state.resp = {
      data: [{
        id: "k1", name: "Integração", permissions: ["read", 5, "write"],
        days_since_rotation: "120", rate_limit_per_minute: "30",
      }],
      error: null,
    };

    const r = await listApiKeys();

    expect(r[0].permissions).toEqual(["read", "write"]);
    expect(r[0].days_since_rotation).toBe(120);
    expect(r[0].rate_limit_per_minute).toBe(30);
    expect(db.state.calls[0].nome).toBe("list_external_api_keys");
  });

  it("permissions inválido vira lista vazia e campos ausentes viram 0", async () => {
    db.state.resp = { data: [{ id: "k1", permissions: "read" }], error: null };

    const r = await listApiKeys();

    expect(r[0].permissions).toEqual([]);
    expect(r[0].days_since_rotation).toBe(0);
    expect(r[0].rate_limit_per_minute).toBe(0);
  });

  it("devolve [] sem dado e propaga erro", async () => {
    await expect(listApiKeys()).resolves.toEqual([]);

    db.state.resp = { data: null, error: new Error("admin only") };
    await expect(listApiKeys()).rejects.toThrow("admin only");
  });
});

describe("apiKeysService — emissão", () => {
  it("createApiKey aplica os padrões", async () => {
    db.state.resp = { data: [{ id: "k1", api_key: "tg_ab", api_secret: "s" }], error: null };

    const r = await createApiKey({ name: "ERP" });

    expect(r.api_secret).toBe("s");
    expect(db.state.calls[0]).toEqual({
      nome: "create_external_api_key",
      args: {
        p_name: "ERP", p_description: undefined, p_system_type: "generic",
        p_permissions: ["read"], p_rate_limit_per_minute: 60,
      },
    });
  });

  it("createApiKey respeita o que foi informado", async () => {
    db.state.resp = { data: [{ id: "k1" }], error: null };

    await createApiKey({
      name: "ERP", description: "sync", systemType: "erp",
      permissions: ["read", "write"], rateLimitPerMinute: 600,
    });

    expect(db.state.calls[0].args).toMatchObject({
      p_description: "sync", p_system_type: "erp",
      p_permissions: ["read", "write"], p_rate_limit_per_minute: 600,
    });
  });

  it("createApiKey falha sem credencial e propaga erro", async () => {
    db.state.resp = { data: [], error: null };
    await expect(createApiKey({ name: "X" })).rejects.toThrow("Não foi possível emitir a chave de API.");

    db.state.resp = { data: null, error: new Error("nome duplicado") };
    await expect(createApiKey({ name: "X" })).rejects.toThrow("nome duplicado");
  });

  it("rotateApiSecret devolve a nova credencial", async () => {
    db.state.resp = { data: [{ id: "k1", api_secret: "novo" }], error: null };

    const r = await rotateApiSecret("k1");

    expect(r.api_secret).toBe("novo");
    expect(db.state.calls[0]).toEqual({ nome: "rotate_external_api_secret", args: { p_id: "k1" } });
  });

  it("rotateApiSecret falha sem credencial e propaga erro", async () => {
    db.state.resp = { data: null, error: null };
    await expect(rotateApiSecret("k1")).rejects.toThrow("Não foi possível rotacionar o segredo.");

    db.state.resp = { data: null, error: new Error("chave revogada") };
    await expect(rotateApiSecret("k1")).rejects.toThrow("chave revogada");
  });
});

describe("apiKeysService — ativação e remoção", () => {
  it("setApiKeyActive envia o novo estado", async () => {
    await setApiKeyActive("k1", false);
    expect(db.state.calls[0]).toEqual({ nome: "set_external_api_key_active", args: { p_id: "k1", p_active: false } });
  });

  it("setApiKeyActive propaga erro", async () => {
    db.state.resp = { data: null, error: new Error("boom") };
    await expect(setApiKeyActive("k1", true)).rejects.toThrow("boom");
  });

  it("deleteApiKey propaga erro e resolve sem erro", async () => {
    await expect(deleteApiKey("k1")).resolves.toBeUndefined();
    expect(db.state.calls[0]).toEqual({ nome: "delete_external_api_key", args: { p_id: "k1" } });

    db.state.resp = { data: null, error: new Error("em uso") };
    await expect(deleteApiKey("k1")).rejects.toThrow("em uso");
  });
});

describe("keysNeedingRotation", () => {
  const chave = (over: any = {}) => ({
    id: "k1", is_active: true, days_since_rotation: ROTATION_MAX_AGE_DAYS, ...over,
  }) as any;

  it("inclui exatamente no limite", () => {
    expect(keysNeedingRotation([chave()])).toHaveLength(1);
  });

  it("ignora chaves inativas e recentes", () => {
    expect(keysNeedingRotation([chave({ is_active: false })])).toHaveLength(0);
    expect(keysNeedingRotation([chave({ days_since_rotation: ROTATION_MAX_AGE_DAYS - 1 })])).toHaveLength(0);
  });

  it("filtra só as vencidas da lista", () => {
    const r = keysNeedingRotation([
      chave({ id: "a", days_since_rotation: 200 }),
      chave({ id: "b", days_since_rotation: 3 }),
      chave({ id: "c", is_active: false, days_since_rotation: 999 }),
    ]);
    expect(r.map((k) => k.id)).toEqual(["a"]);
  });

  it("devolve [] para lista vazia", () => {
    expect(keysNeedingRotation([])).toEqual([]);
  });
});
