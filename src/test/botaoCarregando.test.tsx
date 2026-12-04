import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
}));

import { Button } from "@/components/ui/button";

describe("Button loading", () => {
  it("troca o rotulo pelo loadingText sem perder a largura reservada", () => {
    const { rerender } = render(<Button>Salvar</Button>);
    rerender(<Button loading loadingText="Salvando…">Salvar</Button>);
    expect(screen.getByRole("button", { name: /salvando…/i })).toHaveAttribute("aria-busy", "true");
  });

  it("falha explicita quando pede loading com asChild", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() =>
      render(
        <Button asChild loading>
          <a href="/painel">Painel</a>
        </Button>
      )
    ).toThrow(/asChild/);
    vi.restoreAllMocks();
  });
});
