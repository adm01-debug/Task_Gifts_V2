import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const raiz = process.cwd();
const tela = readFileSync(join(raiz, "src/pages/ExecutiveDashboard.tsx"), "utf8");
const migration = readFileSync(
  join(raiz, "supabase/migrations/20261230124500_e513_horas_de_treino_reais.sql"),
  "utf8",
);

describe("dashboard executivo nao inventa numero (E513)", () => {
  it("o score do grafico vem do banco, sem soma de nivel com assiduidade", () => {
    // A formula antiga (nivel * 10 + assiduidade * 0.5) juntava duas unidades
    // diferentes e ainda mascarava score zero com um numero inventado.
    expect(tela).not.toContain("avgLevel * 10");
    expect(tela).not.toContain("punctualityRate * 0.5");
    expect(tela).toContain("score: Number(d.score) || 0");
  });

  it("o eixo do grafico vai de 0 a 100 e a dica escreve a mesma escala", () => {
    expect(tela).toContain("domain={[0, 100]}");
    expect(tela).toContain("de 100");
    expect(tela).not.toContain(" pts (");
  });

  it("horas de treino vem da duracao real do modulo, nao de uma constante", () => {
    // A conta antiga era `module_progress concluido * 0.25` -- tratava todo
    // modulo como 15 minutos fixos, ignorando trail_modules.duration_minutes.
    // O 0.25 so pode aparecer no comentario que explica o defeito antigo.
    const codigo = migration
      .split("\n")
      .filter((linha) => !linha.trimStart().startsWith("--"))
      .join("\n");
    expect(codigo).not.toContain("0.25");
    expect(migration).toContain("tm.duration_minutes");
    expect(migration).toContain("mp.completed_at IS NOT NULL");
  });
});
