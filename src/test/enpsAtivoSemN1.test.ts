import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Etapa 128: getActiveSurveyForUser fazia um SELECT por questionario ativo.
const fonte = readFileSync(path.resolve(process.cwd(), "src/services/enpsService.ts"), "utf8");
const inicio = fonte.indexOf("async getActiveSurveyForUser");
const fim = fonte.indexOf("async ", inicio + 10);
const metodo = fonte.slice(inicio, fim > inicio ? fim : undefined);

describe("etapa 128: questionario ativo sem N+1", () => {
  it("resolve os questionarios ja respondidos em uma unica consulta", () => {
    expect(metodo).toContain('.from("enps_responses")');
    expect(metodo).toMatch(/\.in\("survey_id", ativos\.map\(\(s\) => s\.id\)\)/);
    expect(metodo).toContain("new Set(");
  });

  it("nao chama hasResponded dentro do laco", () => {
    expect(metodo).not.toContain("hasResponded");
    expect(metodo).not.toMatch(/for \(const survey of ativos\) \{\s*const hasResponded/);
  });

  it("sem questionario ativo nao faz consulta extra", () => {
    expect(metodo).toMatch(/ativos\.length === 0\) return null/);
  });
});
