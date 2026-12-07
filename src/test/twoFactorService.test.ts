import { beforeEach, describe, expect, it, vi } from "vitest";
import * as OTPAuth from "otpauth";
import { twoFactorService } from "@/services/twoFactorService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], logs: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "insert", "update"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    log: (...a: any[]) => state.logs.push(a),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from } }));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: (...a: any[]) => h.log(...a), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

const settings = (over: any = {}) => ({
  id: "s1", user_id: "u1", is_enabled: true, verified_at: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", ...over });

const codigoAtual = (secret: string) =>
  new OTPAuth.TOTP({ algorithm: "SHA1", digits: 6, period: 30, secret: OTPAuth.Secret.fromBase32(secret) }).generate();

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.logs.length = 0;
});

describe("twoFactorService.getSettings", () => {
  it("busca as configurações do usuário", async () => {
    h.ler("user_two_factor", { data: settings(), error: null });

    const r = await twoFactorService.getSettings("u1");

    expect(h.tabela("user_two_factor").find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
    expect(r?.is_enabled).toBe(true);
  });

  it("não expõe segredo nem códigos de recuperação", async () => {
    h.ler("user_two_factor", { data: settings(), error: null });

    await twoFactorService.getSettings("u1");

    const colunas = String(h.tabela("user_two_factor").find((x: any) => x.op === "select").args[0]);
    expect(colunas).not.toContain("totp_secret");
    expect(colunas).not.toContain("backup_codes");
  });

  it("sem configuração devolve null", async () => {
    h.ler("user_two_factor", { data: null, error: null });

    await expect(twoFactorService.getSettings("u1")).resolves.toBeNull();
  });

  it("erro propaga com registro", async () => {
    h.ler("user_two_factor", { data: null, error: { message: "rls" } });

    await expect(twoFactorService.getSettings("u1")).rejects.toEqual({ message: "rls" });
    expect(h.state.logs[0][0]).toBe("getSettings");
  });
});

describe("twoFactorService.setupTwoFactor", () => {
  it("cria configuração nova desativada", async () => {
    h.ler("user_two_factor", { data: null, error: null }, { error: null });

    const r = await twoFactorService.setupTwoFactor("u1", "ana@promo.com");

    const ins = h.tabela("user_two_factor").find((x: any) => x.op === "insert");
    expect(ins.args[0]).toMatchObject({ user_id: "u1", is_enabled: false });
    expect(r.secret.length).toBeGreaterThan(20);
  });

  it("atualiza a configuração existente, desativando até a verificação", async () => {
    h.ler("user_two_factor", { data: settings(), error: null }, { error: null });

    await twoFactorService.setupTwoFactor("u1", "ana@promo.com");

    const up = h.tabela("user_two_factor").find((x: any) => x.op === "update");
    expect(up.args[0]).toMatchObject({ is_enabled: false, verified_at: null });
    expect(h.tabela("user_two_factor").some((x: any) => x.op === "insert")).toBe(false);
  });

  it("gera 8 códigos de recuperação únicos de 8 caracteres", async () => {
    h.ler("user_two_factor", { data: null, error: null }, { error: null });

    const r = await twoFactorService.setupTwoFactor("u1", "ana@promo.com");

    expect(r.backupCodes).toHaveLength(8);
    expect(new Set(r.backupCodes).size).toBe(8);
    r.backupCodes.forEach((c) => {
      expect(c).toHaveLength(8);
      expect(c).toMatch(/^[A-HJ-NP-Z2-9]{8}$/); // sem I, O, 0, 1
    });
  });

  it("a URL do QR contém o emissor e o e-mail", async () => {
    h.ler("user_two_factor", { data: null, error: null }, { error: null });

    const r = await twoFactorService.setupTwoFactor("u1", "ana@promo.com");

    expect(r.qrCodeUrl.startsWith("otpauth://totp/")).toBe(true);
    expect(decodeURIComponent(r.qrCodeUrl)).toContain("GameficaRH");
    expect(decodeURIComponent(r.qrCodeUrl)).toContain("ana@promo.com");
    expect(r.qrCodeUrl).toContain(`secret=${r.secret}`);
  });

  it("gera segredos diferentes a cada chamada", async () => {
    h.ler("user_two_factor", { data: null, error: null }, { error: null }, { data: null, error: null }, { error: null });

    const a = await twoFactorService.setupTwoFactor("u1", "a@b.com");
    const b = await twoFactorService.setupTwoFactor("u1", "a@b.com");

    expect(a.secret).not.toBe(b.secret);
    expect(a.backupCodes).not.toEqual(b.backupCodes);
  });

  it("erro ao gravar propaga", async () => {
    h.ler("user_two_factor", { data: null, error: null }, { error: { message: "check" } });

    await expect(twoFactorService.setupTwoFactor("u1", "a@b.com")).rejects.toEqual({ message: "check" });
  });
});

describe("twoFactorService.verifyAndEnable", () => {
  it("aceita o código correto e ativa o 2FA", async () => {
    const secret = new OTPAuth.Secret({ size: 20 }).base32;
    h.ler("user_two_factor", { data: { totp_secret: secret }, error: null }, { error: null });

    const r = await twoFactorService.verifyAndEnable("u1", codigoAtual(secret));

    expect(r).toBe(true);
    const up = h.tabela("user_two_factor").find((x: any) => x.op === "update");
    expect(up.args[0].is_enabled).toBe(true);
    expect(Number.isNaN(Date.parse(up.args[0].verified_at))).toBe(false);
  });

  it("recusa código errado sem ativar", async () => {
    const secret = new OTPAuth.Secret({ size: 20 }).base32;
    h.ler("user_two_factor", { data: { totp_secret: secret }, error: null });

    const r = await twoFactorService.verifyAndEnable("u1", "000000");

    expect(r).toBe(false);
    expect(h.tabela("user_two_factor").some((x: any) => x.op === "update")).toBe(false);
  });

  it("falha quando o 2FA nunca foi configurado", async () => {
    h.ler("user_two_factor", { data: null, error: null });

    await expect(twoFactorService.verifyAndEnable("u1", "123456")).rejects.toThrow("2FA não configurado.");
  });

  it("falha quando o segredo está vazio", async () => {
    h.ler("user_two_factor", { data: { totp_secret: "" }, error: null });

    await expect(twoFactorService.verifyAndEnable("u1", "123456")).rejects.toThrow("2FA não configurado.");
  });

  it("erro ao ativar propaga", async () => {
    const secret = new OTPAuth.Secret({ size: 20 }).base32;
    h.ler("user_two_factor", { data: { totp_secret: secret }, error: null }, { error: { message: "x" } });

    await expect(twoFactorService.verifyAndEnable("u1", codigoAtual(secret))).rejects.toEqual({ message: "x" });
  });
});

describe("twoFactorService.verifyToken", () => {
  it("sem 2FA ativo nega por padrão (ação sensível)", async () => {
    h.ler("user_two_factor", { data: settings({ is_enabled: false }), error: null });

    await expect(twoFactorService.verifyToken("u1", "123456")).resolves.toBe(false);
  });

  it("sem 2FA ativo libera quando o fluxo é login por senha", async () => {
    h.ler("user_two_factor", { data: settings({ is_enabled: false }), error: null });

    await expect(twoFactorService.verifyToken("u1", "123456", "liberar")).resolves.toBe(true);
  });

  it("sem registro nega por padrão e libera no login", async () => {
    h.ler("user_two_factor", { data: null, error: null });
    await expect(twoFactorService.verifyToken("u1", "1")).resolves.toBe(false);

    h.state.calls.length = 0;
    h.ler("user_two_factor", { data: null, error: null });
    await expect(twoFactorService.verifyToken("u1", "1", "liberar")).resolves.toBe(true);
  });

  it("aceita código TOTP válido", async () => {
    const secret = new OTPAuth.Secret({ size: 20 }).base32;
    h.ler("user_two_factor", { data: { totp_secret: secret, backup_codes: [], is_enabled: true }, error: null });

    await expect(twoFactorService.verifyToken("u1", codigoAtual(secret))).resolves.toBe(true);
  });

  it("recusa código TOTP inválido", async () => {
    const secret = new OTPAuth.Secret({ size: 20 }).base32;
    h.ler("user_two_factor", { data: { totp_secret: secret, backup_codes: [], is_enabled: true }, error: null });

    await expect(twoFactorService.verifyToken("u1", "000000")).resolves.toBe(false);
  });

  it("aceita código de recuperação ignorando maiúsculas/minúsculas", async () => {
    const secret = new OTPAuth.Secret({ size: 20 }).base32;
    h.ler("user_two_factor",
      { data: { totp_secret: secret, backup_codes: ["ABCDEFGH", "IJKLMNPQ"], is_enabled: true }, error: null },
      { error: null });

    await expect(twoFactorService.verifyToken("u1", "abcdefgh")).resolves.toBe(true);
  });

  it("consome o código de recuperação depois do uso", async () => {
    const secret = new OTPAuth.Secret({ size: 20 }).base32;
    h.ler("user_two_factor",
      { data: { totp_secret: secret, backup_codes: ["ABCDEFGH", "IJKLMNPQ"], is_enabled: true }, error: null },
      { error: null });

    await twoFactorService.verifyToken("u1", "ABCDEFGH");

    expect(h.tabela("user_two_factor").find((x: any) => x.op === "update").args[0]).toEqual({ backup_codes: ["IJKLMNPQ"] });
  });

  it("o mesmo código de recuperação não serve duas vezes", async () => {
    const secret = new OTPAuth.Secret({ size: 20 }).base32;
    h.ler("user_two_factor",
      { data: { totp_secret: secret, backup_codes: ["ABCDEFGH"], is_enabled: true }, error: null },
      { error: null },
      { data: { totp_secret: secret, backup_codes: [], is_enabled: true }, error: null });

    await expect(twoFactorService.verifyToken("u1", "ABCDEFGH")).resolves.toBe(true);
    await expect(twoFactorService.verifyToken("u1", "ABCDEFGH")).resolves.toBe(false);
  });

  it("erro de consulta nega e registra, sem lançar", async () => {
    h.ler("user_two_factor", { data: null, error: { message: "rede" } });

    await expect(twoFactorService.verifyToken("u1", "123456")).resolves.toBe(false);
    expect(h.state.logs[0][0]).toBe("verifyToken");
  });
});

describe("twoFactorService.disable", () => {
  it("desliga e limpa segredo e códigos", async () => {
    h.ler("user_two_factor", { error: null });

    await twoFactorService.disable("u1");

    const up = h.tabela("user_two_factor").find((x: any) => x.op === "update");
    expect(up.args[0]).toEqual({ is_enabled: false, totp_secret: "", backup_codes: [], verified_at: "" });
    expect(h.tabela("user_two_factor").find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
  });

  it("erro propaga", async () => {
    h.ler("user_two_factor", { error: { message: "x" } });

    await expect(twoFactorService.disable("u1")).rejects.toEqual({ message: "x" });
  });
});

describe("twoFactorService.isTwoFactorEnabled", () => {
  it("verdadeiro quando ativo", async () => {
    h.ler("user_two_factor", { data: { is_enabled: true }, error: null });

    await expect(twoFactorService.isTwoFactorEnabled("u1")).resolves.toBe(true);
  });

  it("falso quando desativado", async () => {
    h.ler("user_two_factor", { data: { is_enabled: false }, error: null });

    await expect(twoFactorService.isTwoFactorEnabled("u1")).resolves.toBe(false);
  });

  it("falso quando não há registro", async () => {
    h.ler("user_two_factor", { data: null, error: null });

    await expect(twoFactorService.isTwoFactorEnabled("u1")).resolves.toBe(false);
  });

  it("erro de consulta assume desativado e registra", async () => {
    h.ler("user_two_factor", { data: null, error: { message: "x" } });

    await expect(twoFactorService.isTwoFactorEnabled("u1")).resolves.toBe(false);
    expect(h.state.logs[0][0]).toBe("isEnabled");
  });
});
