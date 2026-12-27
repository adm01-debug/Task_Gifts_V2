import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const cartao = readFileSync(resolve(__dirname, "../components/engagement/plans/ActionPlanCard.tsx"), "utf8");
const pagina = readFileSync(resolve(__dirname, "../pages/ActionPlans.tsx"), "utf8");

describe("plano de acao com texto longo", () => {
  it("o titulo do cartao quebra palavra", () => {
    expect(cartao).toContain("min-w-0 text-base leading-snug break-words");
  });

  it("a linha de progresso quebra em vez de empurrar o alvo", () => {
    expect(cartao).toContain("flex flex-wrap items-center justify-between gap-x-2 text-xs");
  });

  it("o titulo e a causa raiz do detalhe quebram palavra", () => {
    expect(pagina).toContain('className="text-lg font-semibold break-words"');
    expect(pagina).toContain('className="text-sm text-muted-foreground break-words"');
  });
});
