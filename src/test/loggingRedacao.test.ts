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

describe("logger: o console de producao nao recebe PII", () => {
  // O buffer e o Sentry ja eram redigidos; o console recebia o objeto cru.
  // Um erro do Supabase traz e-mail e ids, e cai no console de quem usa o app.
  const SENSIVEL = {
    email: "colaborador@promobrindes.test",
    password: "senha-em-texto",
    access_token: "eyJhbGciOi.token",
    cpf: "123.456.789-00",
    telefone: "11999998888",
    campanha_id: "abc-123",
  };

  beforeEach(() => {
    logger.clearLogs();
  });

  it("error: console recebe versao redigida, nao o objeto cru", () => {
    const espiao = vi.spyOn(console, "error").mockImplementation(() => {});
    logger.error("falha ao resgatar", "loja", SENSIVEL);
    expect(espiao).toHaveBeenCalledOnce();
    const impresso = JSON.stringify(espiao.mock.calls[0]);
    for (const segredo of [
      "colaborador@promobrindes.test",
      "senha-em-texto",
      "eyJhbGciOi.token",
      "123.456.789-00",
      "11999998888",
    ]) {
      expect(impresso).not.toContain(segredo);
    }
    // o que nao e' sensivel continua visivel, senao o log perde utilidade
    expect(impresso).toContain("abc-123");
    expect(impresso).toContain("[redigido]");
    espiao.mockRestore();
  });

  it("warn: console recebe versao redigida, nao o objeto cru", () => {
    const espiao = vi.spyOn(console, "warn").mockImplementation(() => {});
    logger.warn("estoque baixo", "loja", SENSIVEL);
    expect(espiao).toHaveBeenCalledOnce();
    const impresso = JSON.stringify(espiao.mock.calls[0]);
    expect(impresso).not.toContain("colaborador@promobrindes.test");
    expect(impresso).not.toContain("eyJhbGciOi.token");
    expect(impresso).toContain("[redigido]");
    espiao.mockRestore();
  });

  it("error com Error de verdade: console mantem mensagem e stack", () => {
    const espiao = vi.spyOn(console, "error").mockImplementation(() => {});
    const erro = new Error("constraint violada");
    logger.error("falhou", "banco", erro);
    const impresso = JSON.stringify(espiao.mock.calls[0]);
    expect(impresso).toContain("constraint violada");
    expect(impresso).toContain("stack");
    espiao.mockRestore();
  });
});
