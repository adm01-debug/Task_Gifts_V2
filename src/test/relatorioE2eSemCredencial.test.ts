import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Etapa 179: o relatório HTML e o trace do Playwright gravam o valor de cada
 * `fill`, e o CI publica `playwright-report/` num repo público. Execução com a
 * conta de teste não pode gerar nenhum dos dois.
 */
// O pacote real não carrega no jsdom (falta TransformStream) e não interessa
// aqui: `defineConfig` só devolve o objeto.
vi.mock("@playwright/test", () => ({
  defineConfig: (config: unknown) => config,
  devices: {},
}));

async function carregarConfig(email: string, senha: string) {
  vi.stubEnv("E2E_EMAIL", email);
  vi.stubEnv("E2E_PASSWORD", senha);
  vi.resetModules();
  return (await import("../../playwright.config")).default;
}

describe("playwright.config e a credencial de teste", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["e-mail e senha", "conta@example.invalid", "senha-ficticia"],
    ["só o e-mail", "conta@example.invalid", ""],
    ["só a senha", "", "senha-ficticia"],
  ])("com %s: sem relatório HTML e sem trace", async (_caso, email, senha) => {
    const config = await carregarConfig(email, senha);

    expect(config.reporter).toBe("list");
    expect(config.use?.trace).toBe("off");
  });

  it("sem credencial (gate anônimo e PR de fork): mantém relatório e trace", async () => {
    const config = await carregarConfig("", "");

    expect(config.reporter).toBe("html");
    expect(config.use?.trace).toBe("on-first-retry");
  });
});
