import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// A pergunta NPS (0 a 10) mostrava a nota escolhida só como troca de fundo,
// indistinguível no meio de onze botões.
const ARQUIVO = "src/components/PulseSurveyWidget.tsx";

describe("nota escolhida na pergunta de 0 a 10", () => {
  const texto = readFileSync(resolve(process.cwd(), ARQUIVO), "utf-8");

  it("o botão escolhido tem anel, negrito e escala", () => {
    expect(texto).toContain("scale-110 font-bold ring-2");
    expect(texto).toContain("ring-destructive");
    expect(texto).toContain("ring-warning");
    expect(texto).toContain("ring-success");
  });

  it("o estado vai para o leitor de tela", () => {
    expect(texto).toContain("aria-pressed={currentAnswer === i}");
    expect(texto).toContain("aria-label={`Nota ${i} de 10`}");
  });

  it("a nota aparece escrita abaixo dos botões", () => {
    expect(texto).toContain("Você escolheu");
  });
});
