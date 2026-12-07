import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => ({ captureException: vi.fn() }));
vi.mock("@sentry/react", () => sentry);

import { logger } from "@/services/loggingService";

let debugSpy: any, infoSpy: any, warnSpy: any, errorSpy: any;

beforeEach(() => {
  logger.clearLogs();
  sentry.captureException.mockClear();
  debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
  infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
  warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  delete (window as any).__GLOBAL_MESSAGE_SYSTEM__;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("buffer de logs", () => {
  it("começa vazio", () => {
    expect(logger.getRecentLogs()).toEqual([]);
  });

  it("registra entrada com nível, mensagem, contexto e carimbo", () => {
    logger.info("mensagem", "contexto", { a: 1 });

    const [entry] = logger.getRecentLogs();
    expect(entry.level).toBe("info");
    expect(entry.message).toBe("mensagem");
    expect(entry.context).toBe("contexto");
    expect(entry.data).toEqual({ a: 1 });
    expect(Number.isNaN(Date.parse(entry.timestamp))).toBe(false);
  });

  it("getRecentLogs limita pela quantidade pedida e devolve os mais novos", () => {
    for (let i = 0; i < 5; i++) logger.info(`m${i}`);

    const r = logger.getRecentLogs(2);

    expect(r.map((e) => e.message)).toEqual(["m3", "m4"]);
  });

  it("padrão de getRecentLogs é 20", () => {
    for (let i = 0; i < 25; i++) logger.info(`m${i}`);

    expect(logger.getRecentLogs()).toHaveLength(20);
  });

  it("mantém no máximo 100 entradas descartando as mais antigas", () => {
    for (let i = 0; i < 120; i++) logger.info(`m${i}`);

    const r = logger.getRecentLogs(200);
    expect(r).toHaveLength(100);
    expect(r[0].message).toBe("m20");
    expect(r[99].message).toBe("m119");
  });

  it("clearLogs zera o buffer", () => {
    logger.warn("x");
    logger.clearLogs();

    expect(logger.getRecentLogs()).toEqual([]);
  });
});

describe("redação de dados sensíveis", () => {
  it.each(["email", "e-mail", "senha", "password", "token", "authorization", "secret", "api_key", "apiKey", "cpf", "telefone", "phone"]) (
    "mascara a chave %s",
    (chave) => {
      logger.info("teste", undefined, { [chave]: "valor-secreto", ok: 1 });

      const entry = logger.getRecentLogs(1)[0];
      expect((entry.data as any)[chave]).toBe("[redigido]");
      expect((entry.data as any).ok).toBe(1);
    },
  );

  it("mascara chaves sensíveis em objetos aninhados", () => {
    logger.info("teste", undefined, { usuario: { email: "a@b.com", nome: "Ana" } });

    const data = logger.getRecentLogs(1)[0].data as any;
    expect(data.usuario.email).toBe("[redigido]");
    expect(data.usuario.nome).toBe("Ana");
  });

  it("mascara dentro de listas", () => {
    logger.info("teste", undefined, [{ token: "abc" }]);

    expect((logger.getRecentLogs(1)[0].data as any)[0].token).toBe("[redigido]");
  });

  it("não redige além de 4 níveis de profundidade", () => {
    logger.info("teste", undefined, { a: { b: { c: { d: { e: { token: "abc" } } } } } });

    const data = logger.getRecentLogs(1)[0].data as any;
    // no nível 5 a redação para de descer
    expect(data.a.b.c.d.e.token).toBe("abc");
  });

  it("converte Error em objeto serializável preservando nome, mensagem e pilha", () => {
    const err = new Error("falhou");
    err.name = "MeuErro";

    logger.info("teste", undefined, err);

    const data = logger.getRecentLogs(1)[0].data as any;
    expect(data.name).toBe("MeuErro");
    expect(data.message).toBe("falhou");
    expect(typeof data.stack).toBe("string");
  });

  it("lista muito longa é truncada em 50 itens", () => {
    logger.info("teste", undefined, Array.from({ length: 120 }, (_, i) => i));

    expect((logger.getRecentLogs(1)[0].data as any[]).length).toBe(50);
  });

  it("valores nulos passam intactos", () => {
    logger.info("teste", undefined, null);

    expect(logger.getRecentLogs(1)[0].data).toBeNull();
  });

  it("o console de erro recebe o dado redigido, nunca o cru", () => {
    logger.error("falha", "ctx", { error: { email: "a@b.com" } });

    const impresso = JSON.stringify(errorSpy.mock.calls[0][1]);
    expect(impresso).toContain("[redigido]");
    expect(impresso).not.toContain("a@b.com");
  });

  it("o console de aviso recebe o dado redigido", () => {
    logger.warn("atenção", undefined, { cpf: "12345678900" });

    const impresso = JSON.stringify(warnSpy.mock.calls[0][1]);
    expect(impresso).not.toContain("12345678900");
    expect(impresso).toContain("[redigido]");
  });
});

describe("formatação do console", () => {
  it("prefixa com o contexto entre colchetes", () => {
    logger.warn("mensagem", "AuthService");

    expect(warnSpy.mock.calls[0][0]).toBe("[AuthService] mensagem");
  });

  it("sem contexto não adiciona colchetes", () => {
    logger.warn("mensagem");

    expect(warnSpy.mock.calls[0][0]).toBe("mensagem");
  });

  it("dado ausente imprime string vazia", () => {
    logger.warn("mensagem");

    expect(warnSpy.mock.calls[0][1]).toBe("");
  });
});

describe("integração com o sistema global de mensagens", () => {
  it("exibe o erro no sistema global quando disponível", () => {
    const showMessage = vi.fn();
    (window as any).__GLOBAL_MESSAGE_SYSTEM__ = { showMessage };

    logger.error("Falha grave", "Pagamento");

    expect(showMessage).toHaveBeenCalledWith("Falha grave", "error", "Pagamento");
  });

  it("usa o título padrão quando não há contexto", () => {
    const showMessage = vi.fn();
    (window as any).__GLOBAL_MESSAGE_SYSTEM__ = { showMessage };

    logger.error("Falha grave");

    expect(showMessage).toHaveBeenCalledWith("Falha grave", "error", "Erro de Sistema");
  });

  it("nunca exibe avisos no sistema global", () => {
    const showMessage = vi.fn();
    (window as any).__GLOBAL_MESSAGE_SYSTEM__ = { showMessage };

    logger.warn("aviso");

    expect(showMessage).not.toHaveBeenCalled();
  });

  it("sistema global ausente não quebra o log", () => {
    expect(() => logger.error("x")).not.toThrow();
  });
});

describe("telemetria Sentry", () => {
  it("envia a exceção com o contexto como tag", () => {
    logger.error("falhou", "Sync", new Error("boom"));

    expect(sentry.captureException).toHaveBeenCalledTimes(1);
    const [excecao, extra] = sentry.captureException.mock.calls[0];
    expect((excecao as Error).message).toBe("boom");
    expect(extra.tags.context).toBe("Sync");
    expect(extra.extra.mensagem).toBe("falhou");
  });

  it("sem contexto usa a tag app", () => {
    logger.error("falhou");

    expect(sentry.captureException.mock.calls[0][1].tags.context).toBe("app");
  });

  it("erro que não é Error é embrulhado com a mensagem", () => {
    logger.error("falhou", "Ctx", "texto solto");

    const excecao = sentry.captureException.mock.calls[0][0] as Error;
    expect(excecao).toBeInstanceOf(Error);
    expect(excecao.message).toBe("falhou");
  });

  it("dados extras vão redigidos", () => {
    logger.error("falhou", "Ctx", { token: "abc123" });

    const impresso = JSON.stringify(sentry.captureException.mock.calls[0][1].extra);
    expect(impresso).toContain("[redigido]");
    expect(impresso).not.toContain("abc123");
  });

  it("falha do Sentry não interfere no log", () => {
    sentry.captureException.mockImplementationOnce(() => { throw new Error("sem rede"); });

    expect(() => logger.error("falhou")).not.toThrow();
    expect(logger.getRecentLogs(1)[0].message).toBe("falhou");
  });

  it("níveis que não são erro não vão para o Sentry", () => {
    logger.info("x");
    logger.warn("y");

    expect(sentry.captureException).not.toHaveBeenCalled();
  });
});

describe("apiError", () => {
  it("padroniza a mensagem com a operação e o motivo", () => {
    logger.apiError("salvarPerfil", new Error("sem conexão"), "Perfil");

    const entry = logger.getRecentLogs(1)[0];
    expect(entry.message).toBe("salvarPerfil failed: sem conexão");
    expect(entry.context).toBe("Perfil");
  });

  it("erro que não é Error é convertido em texto", () => {
    logger.apiError("buscar", "timeout");

    expect(logger.getRecentLogs(1)[0].message).toBe("buscar failed: timeout");
  });

  it("encaminha para o Sentry", () => {
    logger.apiError("buscar", new Error("x"));

    expect(sentry.captureException).toHaveBeenCalledTimes(1);
  });
});

describe("níveis em ambiente de testes (DEV)", () => {
  it("debug imprime no console", () => {
    logger.debug("detalhe", "Ctx");

    expect(debugSpy).toHaveBeenCalled();
    expect(logger.getRecentLogs(1)[0].level).toBe("debug");
  });

  it("info imprime no console", () => {
    logger.info("informação");

    expect(infoSpy).toHaveBeenCalled();
  });

  it("warn e error sempre imprimem", () => {
    logger.warn("w");
    logger.error("e");

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });
});
