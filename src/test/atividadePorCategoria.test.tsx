import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ActivityByTypeCard } from "@/components/analytics/ActivityByTypeCard";
import { larguraDaBarra, maiorContagem } from "@/lib/barrasProporcionais";

const item = (category: string, label: string, count: number) => ({
  category,
  label,
  count,
  color: "#10b981",
});

describe("ActivityByTypeCard", () => {
  it("lista vazia mostra estado vazio em vez de card em branco", () => {
    render(<ActivityByTypeCard activityByType={[]} />);

    expect(screen.getByText("Sem atividade registrada")).toBeInTheDocument();
  });

  it("todos os counts zerados não geram NaN na barra", () => {
    const { container } = render(
      <ActivityByTypeCard activityByType={[item("a", "Acesso", 0), item("b", "Check-in", 0)]} />,
    );

    expect(screen.getByText("Acesso")).toBeInTheDocument();
    expect(container.innerHTML).not.toContain("NaN");
  });

  it("a maior categoria ocupa a barra inteira", () => {
    render(<ActivityByTypeCard activityByType={[item("a", "Acesso", 10), item("b", "Check-in", 5)]} />);

    expect(screen.getByText("10")).toBeInTheDocument();
    expect(larguraDaBarra(10, 10)).toBe("100%");
    expect(larguraDaBarra(5, 10)).toBe("50%");
    expect(larguraDaBarra(0, 0)).toBe("0%");
    expect(maiorContagem([])).toBe(0);
  });
});
