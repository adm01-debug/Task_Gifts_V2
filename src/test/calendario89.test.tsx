import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { Calendar } from "@/components/ui/calendar";

/**
 * E089 do PLANO-150: cada dia media 36 px (h-9) enquanto o botao dentro dele
 * herdava min-h-[44px] do Button — 8 px de sobra que invadiam a semana de
 * baixo. Agora dia e botao tem o mesmo tamanho, 44 px no toque e 40 px no
 * desktop, igual ao resto dos controles (E083).
 */

function classesDosDias(): string[] {
  const { container } = render(<Calendar mode="single" selected={new Date(2026, 0, 15)} />);
  const botoes = Array.from(container.querySelectorAll("button"));
  expect(botoes.length).toBeGreaterThan(20);
  return botoes.map((botao) => botao.className);
}

describe("E089 calendario", () => {
  it("nenhum dia ou seta fica com o tamanho antigo", () => {
    const texto = fs.readFileSync(
      path.resolve(__dirname, "..", "components", "ui", "calendar.tsx"),
      "utf8",
    );
    expect(texto).not.toMatch(/h-9 w-9|h-7 w-7/);
  });

  it("o dia e o botao de dentro medem igual", () => {
    const { container } = render(<Calendar mode="single" selected={new Date(2026, 0, 15)} />);
    const celulas = Array.from(container.querySelectorAll("td"));
    expect(celulas.length).toBeGreaterThan(20);
    for (const celula of celulas) {
      expect(celula.className).toContain("h-11");
      expect(celula.className).toContain("md:h-10");
      expect(celula.className).not.toContain("h-9");
      const botao = celula.querySelector("button");
      if (!botao) continue;
      expect(botao.className).toContain("h-11");
      expect(botao.className).toContain("md:h-10");
      // sem isso o min-h-[44px] do Button venceria o h-11 do desktop
      expect(botao.className).toContain("min-h-0");
    }
  });

  it("as setas de mes sao clicaveis de verdade", () => {
    const { container } = render(<Calendar mode="single" />);
    const setas = Array.from(container.querySelectorAll("button")).filter((botao) =>
      /Previous|Next/i.test(botao.getAttribute("aria-label") ?? botao.className),
    );
    for (const seta of setas) {
      expect(seta.className).toMatch(/h-11/);
      expect(seta.className).toMatch(/w-11/);
      expect(seta.className).toContain("min-h-0");
      expect(seta.className).not.toContain("opacity-50");
    }
  });
});
