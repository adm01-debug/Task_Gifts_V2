import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Progress } from "@/components/ui/progress";

describe("Progress acessível (etapa 99)", () => {
  it("repassa value ao Radix e expõe aria-valuenow", () => {
    render(<Progress value={60} aria-label="Progresso da trilha" />);
    const barra = screen.getByRole("progressbar", { name: "Progresso da trilha" });
    expect(barra).toHaveAttribute("aria-valuenow", "60");
    expect(barra).toHaveAttribute("aria-valuemax", "100");
  });

  it("limita valor fora do intervalo entre 0 e 100", () => {
    const { rerender } = render(<Progress value={160} aria-label="Progresso" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    rerender(<Progress value={-20} aria-label="Progresso" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("sem valor fica indeterminado e não inventa número", () => {
    render(<Progress value={null} aria-label="Carregando" />);
    expect(screen.getByRole("progressbar")).not.toHaveAttribute("aria-valuenow");
  });

  it("usa trilho neutro, não o azul de marca", () => {
    render(<Progress value={30} aria-label="Progresso" />);
    const barra = screen.getByRole("progressbar");
    expect(barra.className).toContain("bg-muted");
    expect(barra.className).not.toContain("bg-secondary");
  });

  it("showValue mostra o percentual em texto além do comprimento", () => {
    render(<Progress value={60} aria-label="Missões" showValue />);
    expect(screen.getByText("60%")).toBeInTheDocument();
  });

  it("valueText aceita contagem ('3 de 5')", () => {
    render(<Progress value={60} aria-label="Missões" showValue valueText="3 de 5" />);
    expect(screen.getByText("3 de 5")).toBeInTheDocument();
  });
});
