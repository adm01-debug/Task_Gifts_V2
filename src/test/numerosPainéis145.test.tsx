import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MetricCard } from "@/components/executive/ExecutiveMetricCard";
import { ScoreBadge } from "@/components/engagement/diagnostics/ScoreBadge";

const ARQUIVOS = [
  "src/pages/BIDashboard.tsx",
  "src/pages/ExecutiveDashboard.tsx",
  "src/pages/ClimateDiagnostics.tsx",
  "src/pages/Nr1Risks.tsx",
  "src/components/executive/ExecutiveMetricCard.tsx",
  "src/components/engagement/diagnostics/PillarHeatmap.tsx",
  "src/components/engagement/diagnostics/ScoreBadge.tsx",
  "src/components/engagement/diagnostics/BenchmarkComparison.tsx",
  "src/components/engagement/nr1/Nr1RiskMatrix.tsx",
  "src/components/climate/ClimateSurveyResults.tsx",
];

describe("E145 — números dos painéis no padrão brasileiro", () => {
  it.each(ARQUIVOS)("%s não usa toFixed nem concatena número cru", (arquivo) => {
    const texto = readFileSync(resolve(process.cwd(), arquivo), "utf8");
    expect(texto).not.toMatch(/toFixed\((1|decimals)\)/);
    expect(texto).not.toMatch(/Meta: \{prefix\}\{target\}\{unit\}/);
    expect(texto).toContain("formatNumber");
  });

  it("mostra a meta como o gestor lê: R$ 50.000", () => {
    render(
      <MetricCard
        title="Receita"
        value={32000}
        target={50000}
        prefix="R$ "
        icon={vi.fn(() => <svg />) as never}
      />,
    );
    expect(screen.getByText("Meta: R$ 50.000")).toBeInTheDocument();
  });

  it("mostra nota decimal com vírgula: 72,0", () => {
    render(<ScoreBadge score={72} />);
    expect(screen.getByText("72,0")).toBeInTheDocument();
  });
});
