import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Guardas de fail-closed do 2FA no lado do cliente. A validação do código roda
 * no servidor (`two_factor_verify`), então o que se prova aqui é a reação do
 * serviço a cada resposta: nunca liberar por falha de rede, nunca trocar erro
 * por "código inválido" e nunca escrever no banco pelo navegador.
 */
const estado: {
  resposta: { data: unknown; error: unknown } | null;
  chamadas: { fn: string; params?: Record<string, unknown> }[];
} = { resposta: null, chamadas: [] };

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (fn: string, params?: Record<string, unknown>) => {
      estado.chamadas.push({ fn, params });
      const r = estado.resposta ?? { data: null, error: null };
      return Promise.resolve(r);
    },
    from: () => {
      throw new Error("o cliente não pode mais escrever em user_two_factor");
    },
  },
}));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

import { twoFactorService } from "@/services/twoFactorService";

describe("twoFactorService.verifyToken (fail-closed)", () => {
  beforeEach(() => {
    estado.resposta = null;
    estado.chamadas.length = 0;
  });

  it("libera o login quando a conta nao tem 2FA (padrao liberar)", async () => {
    estado.resposta = { data: { ok: true, two_factor_active: false }, error: null };
    await expect(twoFactorService.verifyToken("u1", "qualquer", "liberar")).resolves.toBe(true);
  });

  it("nega a reautenticacao quando a conta nao tem 2FA", async () => {
    estado.resposta = { data: { ok: true, two_factor_active: false }, error: null };
    await expect(twoFactorService.verifyToken("u1", "qualquer")).resolves.toBe(false);
    await expect(twoFactorService.verifyToken("u1", "qualquer", "negar")).resolves.toBe(false);
  });

  it("nega quando a verificacao no servidor falha", async () => {
    estado.resposta = { data: null, error: { message: "permission denied" } };
    await expect(twoFactorService.verifyToken("u1", "qualquer", "liberar")).resolves.toBe(false);
  });

  it("nega codigo errado em conta com 2FA ativo", async () => {
    estado.resposta = { data: { ok: true, two_factor_active: true, valid: false }, error: null };
    await expect(twoFactorService.verifyToken("u1", "ZZZZZZZZ", "liberar")).resolves.toBe(false);
  });
});