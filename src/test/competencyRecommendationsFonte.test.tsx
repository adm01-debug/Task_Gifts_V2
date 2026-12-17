import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import { CompetencyRecommendationsDialog } from "@/components/manager/CompetencyRecommendationsDialog";

const resposta = {
  analysis: { strengths: ["Foco"], gaps: ["Delegação"], nextSteps: "Pratique delegação." },
  recommendations: [
    { trailId: "t1", title: "Trilha A", reason: "porque sim", priority: "alta" as const, skillGap: "Delegação" },
  ],
};

const renderDialog = (source: "ia" | "heuristica") =>
  render(
    <CompetencyRecommendationsDialog
      open
      onOpenChange={() => {}}
      memberName="Ana"
      isLoading={false}
      recommendations={{ ...resposta, source }}
    />,
  );

describe("CompetencyRecommendationsDialog — aviso de fonte", () => {
  it("avisa o gestor quando a resposta veio da heuristica", () => {
    renderDialog("heuristica");

    expect(screen.getByText("por regras")).toBeInTheDocument();
    expect(screen.getByText(/regras de departamento/i)).toBeInTheDocument();
  });

  it("nao avisa quando a resposta veio da IA", () => {
    renderDialog("ia");

    expect(screen.getByText("Trilha A")).toBeInTheDocument();
    expect(screen.queryByText("por regras")).not.toBeInTheDocument();
    expect(screen.queryByText(/regras de departamento/i)).not.toBeInTheDocument();
  });
});
