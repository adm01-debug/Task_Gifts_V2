import { describe, it, expect, vi, beforeEach } from "vitest";

const estado: {
  dados: { totp_secret: string; backup_codes: string[]; is_enabled: boolean } | null;
  erro: unknown;
} = { dados: null, erro: null };

vi.mock("@/integrations/supabase/client", () => {
  const encadeavel: Record<string, unknown> = {};
  const devolve = () => Promise.resolve({ data: estado.dados, error: estado.erro });
  encadeavel.select = () => encadeavel;
  encadeavel.eq = () => encadeavel;
  encadeavel.update = () => encadeavel;
  encadeavel.maybeSingle = devolve;
  encadeavel.single = devolve;
  return { supabase: { from: () => encadeavel } };
});

import { twoFactorService } from "@/services/twoFactorService";

describe("twoFactorService.verifyToken", () => {
  beforeEach(() => {
    estado.dados = null;
    estado.erro = null;
  });

  it("libera o login quando a conta nao tem 2FA (padrao liberar)", async () => {
    await expect(twoFactorService.verifyToken("u1", "qualquer", "liberar")).resolves.toBe(true);
  });

  it("nega a reautenticacao quando a conta nao tem 2FA", async () => {
    await expect(twoFactorService.verifyToken("u1", "qualquer")).resolves.toBe(false);
    await expect(twoFactorService.verifyToken("u1", "qualquer", "negar")).resolves.toBe(false);
  });

  it("nega quando a leitura da configuracao falha", async () => {
    estado.erro = { message: "permission denied" };
    await expect(twoFactorService.verifyToken("u1", "qualquer", "liberar")).resolves.toBe(false);
  });

  it("nega codigo errado em conta com 2FA ativo", async () => {
    estado.dados = { totp_secret: "JBSWY3DPEHPK3PXP", backup_codes: ["AAAAAAAA"], is_enabled: true };
    await expect(twoFactorService.verifyToken("u1", "ZZZZZZZZ", "liberar")).resolves.toBe(false);
  });
});
