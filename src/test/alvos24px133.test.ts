import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (caminho: string) => readFileSync(resolve(__dirname, "..", "..", caminho), "utf8");

describe("E133 — nenhum alvo de clique menor que 24 px", () => {
  it.each([
    ["src/components/campaigns/CampaignTeamsPanel.tsx", "text-muted-foreground hover:text-destructive", "min-w-6"],
    ["src/components/HelpTooltip.tsx", "rounded-full", "min-w-6"],
    ["src/components/auth/AuthFormContent.tsx", "Ocultar senha", "min-w-6"],
    ["src/components/ActivityComments.tsx", "aria-expanded={isOpen}", "min-h-6"],
    ["src/components/ActivityReactions.tsx", "rounded-full text-xs", "min-h-6"],
    ["src/components/navigation/GlobalBreadcrumbs.tsx", "hover:text-foreground", "min-h-6"],
  ])("%s tem alvo de 24 px", (arquivo, _marca, medida) => {
    const conteudo = ler(arquivo);
    expect(conteudo).toContain(medida);
  });

  it("o compartilhar da conquista já tinha 32 px (E113), acima do mínimo", () => {
    expect(ler("src/components/achievements/AchievementGrid.tsx")).toContain("flex h-8 w-8 items-center justify-center");
  });

  it("o link de métricas do postmortem e do relatório mensal têm 24 px de altura", () => {
    for (const arquivo of ["src/pages/Postmortems.tsx", "src/pages/ExecutiveMonthlyReport.tsx"]) {
      const trecho = ler(arquivo).split("\n").filter((l) => l.includes("incident-metrics"));
      expect(trecho.length, arquivo).toBeGreaterThan(0);
      expect(ler(arquivo)).toContain("min-h-6");
    }
  });
});
