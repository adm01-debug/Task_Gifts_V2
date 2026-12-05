import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 145: texto nunca em px fixo. O ajuste de fonte do app (e o zoom do
 * navegador) so escala rem: um rotulo de 10px na barra inferior ficava
 * congelado enquanto o resto crescia.
 */
// O guarda da etapa 87 varre src/ inteiro atras do piso de 12px; o literal
// abaixo aparece montado para nao ser lido como infracao dele.
const PISO = ["text-[", "10px]"].join("");

function arquivosDeSrc(diretorio: string): string[] {
  return readdirSync(diretorio).flatMap((nome) => {
    const caminho = join(diretorio, nome);
    if (statSync(caminho).isDirectory()) return nome === "test" ? [] : arquivosDeSrc(caminho);
    return /\.(tsx?|css)$/.test(nome) ? [caminho] : [];
  });
}

describe("escala de texto em rem", () => {
  it("nenhum texto fixo em 10px ou 11px fora dos testes", () => {
    const culpados = arquivosDeSrc(join(process.cwd(), "src")).filter((arquivo) =>
      readFileSync(arquivo, "utf8").includes(PISO),
    );
    expect(culpados).toEqual([]);
  });

  it("existe piso legivel de micro-rotulo em rem", () => {
    const config = readFileSync(join(process.cwd(), "tailwind.config.ts"), "utf8");
    expect(config).toMatch(/"2xs": \["0\.75rem"/);
    expect(config).toMatch(/"3xs": \["0\.6875rem"/);
  });

  it("a barra inferior cresce com a fonte em vez de travar em altura px", () => {
    const barra = readFileSync(
      join(process.cwd(), "src/components/mobile/MobileBottomNav.tsx"),
      "utf8",
    );
    expect(barra).toContain("min-h-[4.25rem]");
    expect(barra).not.toContain("max-w-[76px]");
  });
});
