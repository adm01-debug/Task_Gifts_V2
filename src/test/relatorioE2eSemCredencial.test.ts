import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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

describe("ci.yml e a credencial de teste", () => {
  // Sem as linhas de comentário, para a explicação no YAML não contar.
  const ci = readFileSync(resolve(process.cwd(), ".github/workflows/ci.yml"), "utf8")
    .split("\n")
    .filter((linha) => !linha.trim().startsWith("#"))
    .join("\n");

  it("não publica test-results/: o error-context.md guarda a senha mesmo sem trace", () => {
    expect(ci).toContain("playwright-report/");
    expect(ci).not.toContain("test-results");
  });

  it("não passa --reporter na linha de comando, que venceria o config", () => {
    expect(ci).toContain("playwright test");
    expect(ci).not.toMatch(/playwright test.*--reporter/);
  });
});
