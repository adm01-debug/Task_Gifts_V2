import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { DesktopBackButton } from "@/components/navigation/DesktopBackButton";

/**
 * Etapa 11: pagina filha nomeia o destino no Voltar (/loja/admin ->
 * "Voltar para Marketplace"; /quest-builder -> "Voltar para Painel Gestor"),
 * com o mesmo texto no aria-label (WCAG 2.5.3).
 */

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn() }),
}));

function montar(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <DesktopBackButton />
    </MemoryRouter>,
  );
}

describe("Voltar com destino", () => {
  it("nomeia o pai em /loja/admin", () => {
    montar("/loja/admin");
    const botao = screen.getByRole("button", { name: "Voltar para Marketplace" });
    expect(botao).toBeTruthy();
    expect(screen.getByText("Voltar para Marketplace")).toBeTruthy();
  });

  it("nomeia o pai em /quest-builder", () => {
    montar("/quest-builder");
    expect(screen.getByRole("button", { name: "Voltar para Painel Gestor" })).toBeTruthy();
  });

  it("respeita o destino explicito da pagina mantendo o nome", () => {
    montar("/audit");
    expect(screen.getByRole("button", { name: "Voltar para Painel Admin" })).toBeTruthy();
  });

  it("nomeia o nivel anterior em rota dinamica", () => {
    montar("/trails/abc123");
    expect(screen.getByRole("button", { name: /^Voltar para / })).toBeTruthy();
  });

  it("nao aparece na pagina inicial", () => {
    const { container } = montar("/");
    expect(container.querySelector("button")).toBeNull();
  });
});
