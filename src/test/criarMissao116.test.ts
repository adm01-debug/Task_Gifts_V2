import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = readFileSync(resolve(process.cwd(), "src/pages/QuestBuilder.tsx"), "utf8");

/** E116 — Criar missão com um nome só e sem faixa alta no topo. */
describe("E116 — Criar missão", () => {
  it("não sobrou nenhum termo antigo na tela", () => {
    for (const termo of [
      "Nova quest",
      "Editar quest",
      "Ocultar Preview",
      "Mostrar Preview",
      "Preview da quest",
      "coins",
      "Publicar Quest",
      "Salvar Rascunho",
      "Quest publicada",
    ]) {
      expect(fonte).not.toContain(termo);
    }
  });

  it("a página fala de missão, não de quest", () => {
    expect(fonte).toContain('isEditing ? "Editar missão" : "Nova missão"');
    expect(fonte).toContain("Monte uma missão para sua equipe");
    expect(fonte).toContain("Prévia da missão");
    expect(fonte).toContain("Publicar missão");
    expect(fonte).toContain("Missão publicada");
  });

  it("a prévia é um subtítulo de seção, não um segundo título da página", () => {
    expect(fonte).toMatch(/<h2 className="text-secao text-foreground">\s*Prévia da missão/);
  });

  it("a faixa de botões perde a altura de 88 px", () => {
    expect(fonte).not.toContain("px-4 py-6 border-b");
    expect(fonte).toContain("border-b border-border/50 bg-background/50 px-4 py-2 backdrop-blur-lg");
  });

  it("as recompensas usam moedas", () => {
    expect(fonte).toContain("{coinReward} moedas");
  });
});