import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = readFileSync(resolve(process.cwd(), "src/pages/DailyQuiz.tsx"), "utf8");

describe("E102 — tela de quiz com título e jogos do tamanho do conteúdo", () => {
  it("a tela tem título: o PageShell deixa de esconder o header", () => {
    expect(fonte).not.toContain("hideHeader");
    expect(fonte).toMatch(/<PageShell title="Quiz diário"/);
  });

  it("a faixa vazia de 49 px acima do conteúdo não existe mais", () => {
    expect(fonte).not.toContain("py-6 border-b border-border/50 mb-6");
    expect(fonte).toContain('className="mb-4 flex items-center justify-end"');
  });

  it("os cards de jogo não esticam até a altura do ranking", () => {
    expect(fonte).toContain("items-start content-start md:grid-cols-2");
  });

  it("os cards perdem a borda grossa e o degradê da base", () => {
    expect(fonte).not.toMatch(/overflow-hidden border-2/);
    expect(fonte).not.toContain("from-primary/10 to-purple-500/10");
    expect(fonte).not.toContain("from-warning/10 to-warning/10");
    expect(fonte.match(/hover:border-primary\/40 cursor-pointer group"|hover:border-warning\/40 cursor-pointer group"/g)).toHaveLength(2);
  });

  it("ícone e título dos jogos seguem a escala", () => {
    expect(fonte).not.toMatch(/<Sparkles className=\{`w-8 h-8/);
    expect(fonte).not.toMatch(/<Trophy className=\{`w-8 h-8/);
    expect(fonte).not.toContain("text-2xl mt-4");
    expect(fonte.match(/text-secao mt-3/g)).toHaveLength(2);
  });

  it("não sobra import de MobilePageLayout, que a tela nunca usou", () => {
    expect(fonte).not.toContain("MobilePageLayout");
  });
});