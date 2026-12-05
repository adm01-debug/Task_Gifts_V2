import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { AlertTriangle } from "lucide-react";
import { describe, expect, it } from "vitest";
import { Badge, badgeVariants } from "@/components/ui/badge";

const ESTADOS = ["success", "warning", "danger", "info", "neutral"] as const;

describe("etapa 102: StatusBadge único com ícone e tokens", () => {
  it("o Badge ganhou as cinco variantes de estado", () => {
    for (const variante of ESTADOS) {
      const classes = badgeVariants({ variant: variante });
      expect(classes, variante).toContain("border");
      expect(classes).not.toMatch(/bg-(green|red|yellow|amber|blue)-/);
    }
  });

  it("renderiza o ícone ao lado do rótulo, sempre com texto", () => {
    render(
      <Badge variant="warning" icon={AlertTriangle}>
        Aventura em risco
      </Badge>,
    );
    const badge = screen.getByText("Aventura em risco").parentElement;
    expect(badge?.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(badge?.textContent).toBe("Aventura em risco");
  });

  it("nenhum componente usa cor fixa verde/vermelha/amarela para estado", () => {
    const raiz = path.resolve(process.cwd(), "src");
    const achados: string[] = [];
    const varrer = (dir: string) => {
      for (const entrada of readdirSync(dir, { withFileTypes: true })) {
        const completo = path.join(dir, entrada.name);
        if (entrada.isDirectory()) {
          varrer(completo);
          continue;
        }
        if (!/\.(ts|tsx)$/.test(entrada.name)) continue;
        const texto = readFileSync(completo, "utf8");
        if (/(bg|text|border)-(green|red|amber|yellow)-(100|400|500|600|700|900|950)\b/.test(texto)) achados.push(completo);
      }
    };
    varrer(raiz);
    expect(achados).toEqual([]);
  });
});