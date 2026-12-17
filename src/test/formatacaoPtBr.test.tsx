import { describe, it, expect, vi, afterEach } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { formatNumber, formatCoins, formatDate, formatRelative } from "@/lib/format";

const raiz = process.cwd();
function todos(pasta: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(pasta)) {
    const p = join(pasta, nome);
    if (statSync(p).isDirectory()) todos(p, acc);
    else if (/\.(ts|tsx)$/.test(nome) && !nome.includes(".test.")) acc.push(p);
  }
  return acc;
}

describe("formatacao unica em pt-BR (etapa 75)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("usa ponto de milhar e virgula decimal mesmo com o aparelho em en-US", () => {
    vi.spyOn(Navigator.prototype, "language", "get").mockReturnValue("en-US");
    expect(formatNumber(12450)).toBe("12.450");
    expect(formatNumber(1234.5, 1)).toBe("1.234,5");
    expect(formatNumber(null)).toBe("0");
    expect(formatNumber("1234")).toBe("1.234");
  });

  it("formatCoins concorda singular e plural", () => {
    expect(formatCoins(1234)).toBe("1.234 moedas");
    expect(formatCoins(1)).toBe("1 moeda");
    expect(formatCoins(0)).toBe("0 moedas");
  });

  it("formatDate cobre curta, longa, data e hora", () => {
    const data = new Date(2026, 11, 4, 14, 30);
    expect(formatDate(data)).toBe("04/12/2026");
    expect(formatDate(data, "datetime")).toBe("04/12/2026, 14:30");
    expect(formatDate(data, "time")).toBe("14:30");
    expect(formatDate(data, "long")).toContain("dezembro");
    expect(formatDate(null)).toBe("");
    expect(formatDate("data-invalida")).toBe("");
  });

  it("formatRelative fala em portugues", () => {
    expect(formatRelative(new Date())).toBe("agora");
    expect(formatRelative(Date.now() - 3 * 86400_000)).toBe("há 3 dias");
  });

  it("nenhum arquivo do app formata numero ou data sem locale", () => {
    const semLocale = todos(join(raiz, "src"))
      .filter((f) => !f.includes("lib/format.ts"))
      .filter((f) => /toLocaleString\(\)|toLocaleDateString\(\)|toLocaleTimeString\(\)/.test(readFileSync(f, "utf8")));
    expect(semLocale).toEqual([]);
  });
});
