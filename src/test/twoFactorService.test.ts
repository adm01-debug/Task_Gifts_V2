import { beforeEach, describe, expect, it, vi } from "vitest";
import { twoFactorService } from "@/services/twoFactorService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], logs: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  return {
    state,
    rpc: (t: string, params?: any) => {
      state.calls.push({ fn: t, params });
      return Promise.resolve(proxima(t));
    },
    log: (...a: any[]) => state.logs.push(a),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: h.rpc } }));
vi.mock("@/services/loggingService", () => ({
  logger: {
    apiError: (...a: any[]) => h.log(...a),
    warn: (...a: any[]) => h.log(...a),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const status = (over: any = {}) => ({
  ok: true, is_enabled: true, verified_at: null, recovery_codes_left: 8, locked_until: null, ...over });

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.logs.length = 0;
});

describe("twoFactorService.getSettings", () => {
  it("lê o estado pela RPC do servidor, sem tocar na tabela", async () => {
    h.ler("two_factor_status", { data: status(), error: null });

    const r = await twoFactorService.getSettings("u1");

    expect(h.state.calls[0].fn).toBe("two_factor_status");
    expect(r).toEqual({
      is_enabled: true,
      verified_at: null,
      recovery_codes_left: 8,
      locked_until: null,
      session_verified: false,
    });
  });

  it("sem configuração devolve null", async () => {
    h.ler("two_factor_status", { data: { ok: false }, error: null });

    await expect(twoFactorService.getSettings("u1")).resolves.toBeNull();
  });

  it("erro propaga com registro", async () => {
    h.ler("two_factor_status", { data: null, error: { message: "rls" } });

    await expect(twoFactorService.getSettings("u1")).rejects.toEqual({ message: "rls" });
    expect(h.state.logs[0][0]).toBe("getSettings");
  });
});

describe("twoFactorService.setupTwoFactor", () => {
  it("pede o segredo ao servidor e mapeia a resposta", async () => {
    h.ler("two_factor_begin_setup", {
      data: {
        ok: true,
        secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
        otpauth_uri: "otpauth://totp/GameficaRH:ana@promo.com?secret=JBSWY3DPEHPK3PXP",
        recovery_codes: ["abcdef1234", "1234567890"],
      },
      error: null,
    });

    const r = await twoFactorService.setupTwoFactor("u1", "ana@promo.com");

    expect(h.state.calls[0].fn).toBe("two_factor_begin_setup");
    expect(r.secret).toBe("JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP");
    expect(r.qrCodeUrl).toBe("otpauth://totp/GameficaRH:ana@promo.com?secret=JBSWY3DPEHPK3PXP");
    expect(r.backupCodes).toEqual(["abcdef1234", "1234567890"]);
  });

  it("2FA já ativo vira erro legível", async () => {
    h.ler("two_factor_begin_setup", { data: { ok: false, error: "already_enabled" }, error: null });

    await expect(twoFactorService.setupTwoFactor("u1", "a@b.com"))
      .rejects.toThrow("já está ativa");
  });

  it("erro de rede propaga", async () => {
    h.ler("two_factor_begin_setup", { data: null, error: { message: "check" } });

    await expect(twoFactorService.setupTwoFactor("u1", "a@b.com")).rejects.toEqual({ message: "check" });
  });
});

describe("twoFactorService.verifyAndEnable", () => {
  it("ativa quando o servidor confirma o código", async () => {
    h.ler("two_factor_confirm_setup", { data: { ok: true, is_enabled: true }, error: null });

    await expect(twoFactorService.verifyAndEnable("u1", "123456")).resolves.toBe(true);
    expect(h.state.calls[0]).toEqual({ fn: "two_factor_confirm_setup", params: { p_code: "123456" } });
  });

  it("código errado devolve false sem lançar", async () => {
    h.ler("two_factor_confirm_setup", { data: { ok: false, error: "invalid_code" }, error: null });

    await expect(twoFactorService.verifyAndEnable("u1", "000000")).resolves.toBe(false);
  });

  it("bloqueio por tentativas vira erro com o motivo", async () => {
    h.ler("two_factor_confirm_setup", { data: { ok: false, error: "locked" }, error: null });

    await expect(twoFactorService.verifyAndEnable("u1", "000000")).rejects.toThrow("15 minutos");
  });

  it("sem configuração vira erro em vez de liberar", async () => {
    h.ler("two_factor_confirm_setup", { data: { ok: false, error: "not_configured" }, error: null });

    await expect(twoFactorService.verifyAndEnable("u1", "123456")).rejects.toThrow("ainda não foi configurada");
  });

  it("erro de rede propaga", async () => {
    h.ler("two_factor_confirm_setup", { data: null, error: { message: "x" } });

    await expect(twoFactorService.verifyAndEnable("u1", "123456")).rejects.toEqual({ message: "x" });
  });
});

describe("twoFactorService.verifyToken", () => {
  it("sem 2FA ativo nega por padrão (ação sensível)", async () => {
    h.ler("two_factor_verify", { data: { ok: false, error: "not_configured" }, error: null });

    await expect(twoFactorService.verifyToken("u1", "123456")).resolves.toBe(false);
  });

  it("sem 2FA ativo libera quando o fluxo é login por senha", async () => {
    h.ler("two_factor_verify", { data: { ok: true, two_factor_active: false }, error: null });

    await expect(twoFactorService.verifyToken("u1", "123456", "liberar")).resolves.toBe(true);
  });

  it("aceita código válido", async () => {
    h.ler("two_factor_verify", { data: { ok: true, two_factor_active: true, valid: true }, error: null });

    await expect(twoFactorService.verifyToken("u1", "123456")).resolves.toBe(true);
    expect(h.state.calls[0].params).toEqual({ p_code: "123456" });
  });

  it("recusa código inválido e código de recuperação já usado", async () => {
    h.ler("two_factor_verify", { data: { ok: true, two_factor_active: true, valid: false }, error: null });

    await expect(twoFactorService.verifyToken("u1", "000000")).resolves.toBe(false);
  });

  it("bloqueio nega", async () => {
    h.ler("two_factor_verify", { data: { ok: false, error: "locked" }, error: null });

    await expect(twoFactorService.verifyToken("u1", "123456")).resolves.toBe(false);
    expect(h.state.logs.some((l: any[]) => String(l[0]).includes("bloqueada"))).toBe(true);
  });

  it("erro de consulta nega e registra, sem lançar", async () => {
    h.ler("two_factor_verify", { data: null, error: { message: "rede" } });

    await expect(twoFactorService.verifyToken("u1", "123456")).resolves.toBe(false);
    expect(h.state.logs[0][0]).toBe("verifyToken");
  });

  it("normaliza espaços do código digitado", async () => {
    h.ler("two_factor_verify", { data: { ok: true, two_factor_active: true, valid: true }, error: null });

    await twoFactorService.verifyToken("u1", " 123456 ");

    expect(h.state.calls[0].params).toEqual({ p_code: "123456" });
  });
});

describe("twoFactorService.disable", () => {
  it("desliga sem enviar código quando a reautenticação já confirmou", async () => {
    h.ler("two_factor_disable", { data: { ok: true, was_enabled: true }, error: null });

    await twoFactorService.disable("u1");

    expect(h.state.calls[0]).toEqual({ fn: "two_factor_disable", params: {} });
  });

  it("envia o código quando informado", async () => {
    h.ler("two_factor_disable", { data: { ok: true, was_enabled: true }, error: null });

    await twoFactorService.disable("u1", "123456");

    expect(h.state.calls[0].params).toEqual({ p_code: "123456" });
  });

  it("sem reautenticação recente exige confirmação de identidade", async () => {
    h.ler("two_factor_disable", { data: { ok: false, error: "reauth_required" }, error: null });

    await expect(twoFactorService.disable("u1")).rejects.toThrow("Confirme sua identidade");
  });

  it("erro de rede propaga", async () => {
    h.ler("two_factor_disable", { data: null, error: { message: "x" } });

    await expect(twoFactorService.disable("u1")).rejects.toEqual({ message: "x" });
  });
});

describe("twoFactorService.isTwoFactorEnabled", () => {
  it("verdadeiro quando ativo", async () => {
    h.ler("two_factor_status", { data: status({ is_enabled: true }), error: null });

    await expect(twoFactorService.isTwoFactorEnabled("u1")).resolves.toBe(true);
  });

  it("falso quando desativado", async () => {
    h.ler("two_factor_status", { data: status({ is_enabled: false }), error: null });

    await expect(twoFactorService.isTwoFactorEnabled("u1")).resolves.toBe(false);
  });

  it("erro de consulta assume desativado e registra", async () => {
    h.ler("two_factor_status", { data: null, error: { message: "x" } });

    await expect(twoFactorService.isTwoFactorEnabled("u1")).resolves.toBe(false);
    expect(h.state.logs.some((l: any[]) => l[0] === "isEnabled")).toBe(true);
  });
});