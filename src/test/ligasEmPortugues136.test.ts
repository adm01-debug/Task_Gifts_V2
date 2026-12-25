import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (caminho: string) => readFileSync(resolve(__dirname, "..", caminho), "utf8");

describe("E136 — a tela Ligas fala português", () => {
  it("não sobrou texto em inglês militar", () => {
    const proibidos = /Operational level|Cycle reset in|Xp protocol|YIELD|Combat rank|Weekly intel|Global operatives|Live feed|Victory is|Perks da|Field reports|Archive v2|REASSIGNED|INTEL<|Elite performance|Analyze All/;
    expect(ler("components/LeagueCard.tsx")).not.toMatch(proibidos);
    expect(ler("pages/Leagues.tsx")).not.toMatch(proibidos);
  });

  it.each([
    ["components/LeagueCard.tsx", "Sua liga"],
    ["components/LeagueCard.tsx", "Termina em"],
    ["components/LeagueCard.tsx", "Bônus de XP"],
    ["components/LeagueCard.tsx", "Classificação"],
    ["components/LeagueCard.tsx", "Ao vivo"],
    ["pages/Leagues.tsx", "Vantagens da liga"],
    ["pages/Leagues.tsx", "Histórico"],
    ["pages/Leagues.tsx", "Ver todas as ligas"],
  ])("%s mostra %s", (arquivo, texto) => {
    expect(ler(arquivo)).toContain(texto);
  });

  it("o histórico mostra Subiu, Caiu e Manteve", () => {
    const pagina = ler("pages/Leagues.tsx");
    expect(pagina).toContain('"Subiu"');
    expect(pagina).toContain('"Caiu"');
    expect(pagina).toContain('"Manteve"');
    expect(pagina).not.toContain('"PROMOTION"');
  });

  it("o XP do histórico sai em número do Brasil com unidade XP", () => {
    const pagina = ler("pages/Leagues.tsx");
    expect(pagina).toContain('toLocaleString("pt-BR")');
    expect(pagina).toContain(" XP</Badge>");
  });
});
