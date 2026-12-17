import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Pencil, Trash2 } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { TooltipProvider } from "@/components/ui/tooltip";

// @ts-expect-error IconButton sem `label` e recusado pelo TypeScript.
const semLabel = <IconButton icon={<Pencil />} />;

describe("IconButton (etapa 81)", () => {
  it("exige label no TypeScript", () => {
    expect(semLabel).toBeTruthy();
  });

  it("usa o label como nome acessível", () => {
    render(
      <TooltipProvider>
        <IconButton label="Excluir trilha Vendas Q4" icon={<Trash2 />} onClick={vi.fn()} />
      </TooltipProvider>,
    );
    const botao = screen.getByRole("button", { name: "Excluir trilha Vendas Q4" });
    expect(botao.getAttribute("aria-label")).toBe("Excluir trilha Vendas Q4");
    expect(botao.querySelector("svg")?.closest("[aria-hidden='true']")).toBeTruthy();
  });

  it("não deixa botão sem nome acessível em conteúdo misto", () => {
    render(
      <TooltipProvider>
        <IconButton label="Editar departamento" icon={<Pencil />} variant="outline" />
      </TooltipProvider>,
    );
    const botoes = document.querySelectorAll("button");
    for (const b of Array.from(botoes)) {
      const nome = (b.getAttribute("aria-label") ?? b.textContent ?? "").trim();
      expect(nome.length, "botão sem nome acessível").toBeGreaterThan(0);
    }
  });
});
