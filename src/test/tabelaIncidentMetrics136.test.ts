import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Etapa 136: em celular a tabela de 9 colunas nao pode ser lida rolando na horizontal.
const fonte = readFileSync(path.resolve(process.cwd(), "src/pages/IncidentMetrics.tsx"), "utf8");

describe("etapa 136: detalhamento por semana x tipo no celular", () => {
  it("troca a tabela por lista de cards abaixo do breakpoint mobile", () => {
    expect(fonte).toContain('from "@/hooks/use-mobile"');
    expect(fonte).toMatch(/const ehCelular = useIsMobile\(\)/);
    expect(fonte).toMatch(/\) : ehCelular \? \(/);
  });

  it("o card mostra todos os numeros da linha, inclusive o alvo de SLA", () => {
    for (const rotulo of ["Incidentes", "Ack", "Resolved", "P95 MTTR", "MTTA", "MTTR"]) {
      expect(fonte).toContain(`>${rotulo}<`);
    }
    expect(fonte).toContain("alvo");
  });

  it("o selo de SLA e o mesmo nos dois layouts", () => {
    expect(fonte).toMatch(/function SlaBadge\(\{ row \}: \{ row: Row \}\)/);
    expect(fonte.match(/<SlaBadge row=\{r\} \/>/g)).toHaveLength(2);
  });
});
