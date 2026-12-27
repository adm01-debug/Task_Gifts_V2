import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const texto = readFileSync(resolve(__dirname, "../components/campaigns/CampaignTeamsPanel.tsx"), "utf8");

describe("painel de equipes da campanha", () => {
  const bloco = texto.slice(texto.indexOf("const PODIUM = ["), texto.indexOf("];", texto.indexOf("const PODIUM = [")));

  it("nao usa cor crua no segundo lugar do podio", () => {
    expect(bloco).not.toContain("slate-");
    expect(bloco).toContain("from-silver");
  });

  it("o nome da equipe nao fica cortado com reticencias", () => {
    expect(texto).toContain("flex flex-wrap items-center gap-2 font-semibold break-words");
    expect(texto).not.toContain('font-semibold truncate flex items-center gap-2');
  });

  it("o percentual tem largura fixa de digitos", () => {
    expect(texto).toContain('"text-xl font-bold tabular-nums"');
  });
});
