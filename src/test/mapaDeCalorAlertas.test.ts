import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// O mapa de calor tem 24 colunas em 375 px: cada px conta. A célula precisa
// comportar dois dígitos em 12px, e a legenda precisa espelhar as mesmas cores
// que cellColor usa (antes mostrava blue-500, fora da paleta, e repetia a
// amostra de warning/10 duas vezes).
const ARQUIVO = "src/components/security/AlertHeatmap.tsx";

describe("mapa de calor de alertas", () => {
  const texto = readFileSync(resolve(process.cwd(), ARQUIVO), "utf-8");

  it("a célula comporta dois dígitos", () => {
    expect(texto).toContain("minmax(26px, 1fr)");
    expect(texto).toContain("h-[22px]");
    expect(texto).not.toContain("minmax(20px, 1fr)");
  });

  it("a legenda usa as cores do cellColor", () => {
    const legenda = texto.slice(texto.indexOf("Menos"), texto.indexOf("Mais"));
    for (const cor of ["bg-muted/40", "bg-muted\"", "bg-warning/40", "bg-warning\"", "bg-destructive\""]) {
      expect(legenda, `legenda sem ${cor}`).toContain(cor);
    }
    expect(legenda).not.toContain("bg-blue-500");
  });
});
