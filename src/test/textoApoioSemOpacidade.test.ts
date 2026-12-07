import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("etapa 103: texto de apoio sem opacidade", () => {
  it("nenhum texto usa text-muted-foreground/NN ou opacity em PageShell", () => {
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
        // Testes citam a classe de proposito (para garantir a ausencia dela),
        // entao nao entram na varredura — so o codigo de UI entra.
        if (/\.test\.(ts|tsx)$/.test(entrada.name)) continue;
        const texto = readFileSync(completo, "utf8");
        if (/\btext-muted-foreground\/[0-9]/.test(texto)) achados.push(completo);
      }
    };
    varrer(raiz);
    expect(achados).toEqual([]);

    const shell = readFileSync(path.resolve(raiz, "components/navigation/PageShell.tsx"), "utf8");
    expect(shell).not.toMatch(/opacity-(50|60|70|80|90)/);
  });
});