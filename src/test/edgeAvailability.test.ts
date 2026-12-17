import { afterEach, describe, expect, it, vi } from "vitest";

const { isFunctionDeployed } = await import("@/lib/edgeAvailability");

afterEach(() => vi.unstubAllEnvs());

describe("isFunctionDeployed — allowlist compilada", () => {
  it("funcoes presentes em supabase/functions sao reconhecidas sem env", () => {
    vi.stubEnv("VITE_DEPLOYED_EDGE_FUNCTIONS", "");
    // A lista vem do `vite.config.ts`; o deploy publica todas as pastas.
    expect(isFunctionDeployed("push-public-key")).toBe(true);
    expect(isFunctionDeployed("verify-ip")).toBe(true);
    expect(isFunctionDeployed("webhook-ping")).toBe(true);
  });

  it("passkey-auth e ai-coach seguem reconhecidas mesmo sem env", () => {
    vi.stubEnv("VITE_DEPLOYED_EDGE_FUNCTIONS", "");
    expect(isFunctionDeployed("passkey-auth")).toBe(true);
    expect(isFunctionDeployed("ai-coach")).toBe(true);
  });

  it("a env continua adicionando funcao publicada fora do repositorio", () => {
    vi.stubEnv("VITE_DEPLOYED_EDGE_FUNCTIONS", "verify-geo");
    expect(isFunctionDeployed("verify-geo")).toBe(true);
  });

  it("funcao que nao existe no repositorio nem na env continua bloqueada", () => {
    vi.stubEnv("VITE_DEPLOYED_EDGE_FUNCTIONS", "push-public-key");
    expect(isFunctionDeployed("funcao-que-nao-existe")).toBe(false);
    expect(isFunctionDeployed("verify-geo")).toBe(false);
  });
});
