import { beforeEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => ({ captureException: vi.fn() }));
vi.mock("@sentry/react", () => ({ captureException: sentry.captureException }));

import { logger } from "@/services/loggingService";

describe("logger: redação de PII e envio ao Sentry", () => {
  beforeEach(() => {
    sentry.captureException.mockClear();
    logger.clearLogs();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("não guarda e-mail, senha nem token no buffer em memória", () => {
    logger.error("falha ao salvar", "Perfil", {
      email: "pessoa@empresa.com",
      password: "segredo123",
      access_token: "eyJhbGciOi",
      nested: { authorization: "Bearer abc", id: 42 },
    });
    const bruto = JSON.stringify(logger.getRecentLogs(1));
    expect(bruto).not.toContain("pessoa@empresa.com");
    expect(bruto).not.toContain("segredo123");
    expect(bruto).not.toContain("eyJhbGciOi");
    expect(bruto).not.toContain("Bearer abc");
    expect(bruto).toContain("[redigido]");
    expect(bruto).toContain("42");
  });

  it("reporta o erro ao Sentry com o contexto como tag", () => {
    const erro = new Error("quebrou");
    logger.error("falhou", "Loja", erro);
    expect(sentry.captureException).toHaveBeenCalledWith(
      erro,
      expect.objectContaining({ tags: { context: "Loja" } }),
    );
  });

  it("envolve mensagem sem Error num Error, para o Sentry ter stack", () => {
    logger.error("sem objeto de erro", "Ponto");
    const [primeiro] = sentry.captureException.mock.calls[0];
    expect(primeiro).toBeInstanceOf(Error);
    expect((primeiro as Error).message).toBe("sem objeto de erro");
  });
});
