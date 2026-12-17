import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Progress } from "@/components/ui/progress";

/**
 * Etapa 137 do plano de UX: valor e nome no role=progressbar.
 * O Radix ja recebia `value` (etapa 99); o que faltava eram as barras feitas a
 * mao (XP no MobileDrawer, SidebarUserStats e Profile) e a garantia de que toda
 * barra tem nome.
 */

function arquivosTsx(dir: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) arquivosTsx(caminho, acc);
    else if (nome.endsWith(".tsx")) acc.push(caminho);
  }
  return acc;
}

describe("Progress com valor e nome (etapa 137)", () => {
  it("valueText vira aria-valuetext, nao so o numero visual", () => {
    render(<Progress value={64} aria-label="Progresso da trilha" valueText="320 de 500 XP, 64%" />);
    const barra = screen.getByRole("progressbar", { name: "Progresso da trilha" });
    expect(barra).toHaveAttribute("aria-valuenow", "64");
    expect(barra).toHaveAttribute("aria-valuetext", "320 de 500 XP, 64%");
  });

  it("toda barra artesanal de XP e um progressbar nomeado com valor em texto", () => {
    const raiz = join(process.cwd(), "src");
    const comBarra = arquivosTsx(raiz)
      .filter((caminho) => !caminho.includes(`${sep}test${sep}`) && !caminho.includes(`${sep}stories${sep}`))
      .filter((caminho) => readFileSync(caminho, "utf8").includes("xp-bar"));
    expect(comBarra.length).toBeGreaterThanOrEqual(3);

    const semSemantica = comBarra.filter((caminho) => {
      const fonte = readFileSync(caminho, "utf8");
      // Cada trecho que contem a barra visual precisa de role/aria na mesma tag
      // container ou no bloco imediatamente antes do elemento animado.
      const trecho = fonte.slice(Math.max(0, fonte.indexOf("xp-bar") - 1200), fonte.indexOf("xp-bar") + 400);
      return !(trecho.includes('role="progressbar"') && trecho.includes("aria-valuetext") && trecho.includes("aria-label"));
    });
    expect(semSemantica.map((c) => c.replace(process.cwd(), ""))).toEqual([]);
  });
});
