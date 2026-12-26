import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const pagina = readFileSync(resolve(__dirname, "../pages/BIDashboard.tsx"), "utf8");
const aba = readFileSync(resolve(__dirname, "../components/bi/BIOverviewTab.tsx"), "utf8");

describe("nomes de departamento no BI", () => {
  it("o nome nao e cortado na origem do dado", () => {
    expect(pagina).not.toContain("d.name?.substring(0, 12)");
    expect(pagina).toContain("name: d.name || 'N/A'");
  });

  it("o eixo de categorias reserva largura para o nome inteiro", () => {
    expect(aba).toContain("width={150}");
    expect(aba).not.toContain("width={100}");
  });
});
