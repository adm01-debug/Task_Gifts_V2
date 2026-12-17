import { beforeEach, describe, expect, it, vi } from "vitest";

const invokeEdgeSafe = vi.fn();

vi.mock("@/lib/requestId", () => ({ invokeEdgeSafe: (...args: unknown[]) => invokeEdgeSafe(...args) }));
vi.mock("@/lib/edgeAvailability", () => ({ isFunctionDeployed: () => true }));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { limparCacheAcessoIp, verificarAcessoIp } from "@/lib/ipAccess";

describe("verificarAcessoIp (etapa 39)", () => {
  beforeEach(() => {
    limparCacheAcessoIp();
    invokeEdgeSafe.mockReset();
  });

  it("faz uma unica chamada para guard e tela de auth na mesma sessao", async () => {
    invokeEdgeSafe.mockResolvedValue({ data: { allowed: true, ip: "10.0.0.1", reason: "ok", message: "" }, error: null, requestId: "r1" });

    const doGuard = await verificarAcessoIp();
    const daTelaDeAuth = await verificarAcessoIp();

    expect(invokeEdgeSafe).toHaveBeenCalledTimes(1);
    expect(doGuard.ip).toBe("10.0.0.1");
    expect(daTelaDeAuth).toBe(doGuard);
  });

  it("refaz a consulta quando o retry pede para forcar", async () => {
    invokeEdgeSafe.mockResolvedValue({ data: { allowed: false, ip: "10.0.0.2", reason: "fora", message: "" }, error: null, requestId: "r2" });

    const bloqueado = await verificarAcessoIp();
    const retry = await verificarAcessoIp(true);

    expect(invokeEdgeSafe).toHaveBeenCalledTimes(2);
    expect(bloqueado.allowed).toBe(false);
    expect(retry.ip).toBe("10.0.0.2");
  });

  it("libera o acesso e registra telemetria quando a edge falha", async () => {
    invokeEdgeSafe.mockResolvedValue({ data: null, error: { message: "429" }, requestId: "r3" });

    const resultado = await verificarAcessoIp();

    expect(resultado.allowed).toBe(true);
    expect(resultado.reason).toBe("verificacao_indisponivel");
    const { logger } = await import("@/services/loggingService");
    expect(logger.apiError).toHaveBeenCalledTimes(1);
  });
});
