import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const texto = readFileSync(resolve(__dirname, "../pages/CampaignTeamsDashboard.tsx"), "utf8");

describe("selo do podio das campanhas", () => {
  const bloco = texto.slice(texto.indexOf("const PODIUM = ["), texto.indexOf("];", texto.indexOf("const PODIUM = [")));

  it("nao usa cor crua do Tailwind no segundo lugar", () => {
    expect(bloco).not.toContain("slate-");
  });

  it("usa os tokens de medalha do tema nos tres lugares", () => {
    for (const token of ["from-gold", "from-silver", "from-medal-bronze"]) {
      expect(bloco).toContain(token);
    }
  });

  it("o numero do selo nao perde largura nem alinhamento", () => {
    expect(texto).toContain("shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums");
  });
});
