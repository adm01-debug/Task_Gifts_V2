import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf-8");

describe("Rótulos informativos com contraste suficiente (etapa 99)", () => {
  it("o horário da notificação não é reduzido por opacidade", () => {
    const notificacoes = fonte("src/components/NotificationCenter.tsx");
    expect(notificacoes).not.toContain("text-muted-foreground opacity-50");
    expect(notificacoes).toMatch(/tracking-widest text-muted-foreground">/);
  });

  it("os rótulos das métricas do dashboard usam muted-foreground cheio, em 12px", () => {
    const stats = fonte("src/components/StatsGrid.tsx");
    expect(stats).not.toContain("text-muted-foreground/60");
    expect(stats).toMatch(/text-xs font-semibold uppercase[^"]*text-muted-foreground\b(?!\/)/);
  });
});
