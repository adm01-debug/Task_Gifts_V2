import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

describe("E140 — Conquistas e medalhas em linguagem simples", () => {
  const pagina = ler("src/pages/Achievements.tsx");
  const grid = ler("src/components/achievements/AchievementGrid.tsx");
  const medalhas = ler("src/components/BehavioralBadgesWidget.tsx");

  it("a página abre como Conquistas", () => {
    expect(pagina).toContain('title="Conquistas"');
    expect(pagina).toContain('subtitle="Veja o que você já desbloqueou e o que falta"');
    expect(pagina).not.toContain("Terminal de conquistas");
  });

  it("o resumo fala em progresso e conquistas, sem posto militar", () => {
    expect(pagina).toContain("Seu progresso");
    expect(pagina).toContain("conquistas desbloqueadas");
    expect(pagina).not.toContain("Registros de elite");
    expect(pagina).not.toContain("Operador Nível");
    expect(pagina).toContain(">Todas<".replace(/[<>]/g, "") || "Todas");
    expect(pagina).not.toContain("Todos arquivos");
  });

  it("as raridades usam nomes comuns", () => {
    expect(pagina).toContain('label: "Iniciante"');
    expect(grid).toContain('label: "Iniciante"');
    expect(pagina).not.toContain('label: "Recruta"');
  });

  it("o cartão da conquista mostra moedas e data no padrão brasileiro", () => {
    expect(grid).toContain("moedas");
    expect(grid).not.toContain("TOKENS");
    expect(grid).toContain('"dd/MM/yyyy"');
    expect(grid).toContain("Desbloqueada em");
    expect(grid).not.toContain("ARQUIVO DESBLOQUEADO");
    expect(grid).not.toContain("italic");
  });

  it("o bloco de comportamento vira Medalhas de comportamento", () => {
    expect(medalhas).toContain("Medalhas de comportamento");
    expect(medalhas).toContain("Conquistadas");
    expect(medalhas).toContain("Tudo concluído");
    expect(medalhas).not.toContain("Badges de conduta");
    expect(medalhas).not.toContain("Protocolos ativos");
    expect(medalhas).not.toContain("italic");
    expect(medalhas).not.toContain("uppercase");
  });

  it("a raridade da medalha aparece traduzida", () => {
    expect(medalhas).toContain("RÓTULOS_DE_RARIDADE[badge.rarity]");
    for (const rotulo of ["Comum", "Raro", "Épico", "Lendário"]) {
      expect(medalhas).toContain(rotulo);
    }
  });
});
