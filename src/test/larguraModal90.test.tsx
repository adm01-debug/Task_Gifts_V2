import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

/**
 * E090 do PLANO-150: 60 arquivos pediam a largura do modal a mao (70
 * declaracoes espalhadas por 9 valores: max-w-md, max-w-2xl, 500, 520, 600,
 * 700px...). Agora sao tres: sm = 400px, md = 512px (max-w-lg, o padrao) e
 * lg = 768px (max-w-3xl). Quem nao pede nada recebe md.
 */

function larguraAtual(ui: React.ReactElement): string {
  render(ui);
  const conteudo = document.querySelector('[role="dialog"]');
  expect(conteudo).not.toBeNull();
  return (conteudo as HTMLElement).className;
}

describe("E090 largura de modal", () => {
  it("sem size o modal abre no tamanho de formulario", () => {
    const classes = larguraAtual(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Sem largura declarada</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    expect(classes).toContain("max-w-lg");
    expect(classes).not.toContain("max-w-md");
    expect(classes).not.toContain("max-w-2xl");
  });

  it("cada tamanho tem a sua largura", () => {
    const medida = (size: "sm" | "md" | "lg") => {
      const hospede = document.createElement("div");
      document.body.appendChild(hospede);
      const classes = larguraAtual(
        <Dialog open>
          <DialogContent size={size}>
            <DialogTitle>{size}</DialogTitle>
          </DialogContent>
        </Dialog>,
      );
      hospede.remove();
      return classes;
    };

    expect(medida("sm")).toContain("max-w-[400px]");
    expect(medida("md")).toContain("max-w-lg");
    expect(medida("lg")).toContain("max-w-3xl");
  });

  it("nenhuma tela volta a pedir largura de modal a mao", async () => {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const raiz = path.resolve(__dirname, "..", "..");
    const pastas = [path.join(raiz, "src", "components"), path.join(raiz, "src", "pages")];

    // O texto e' quebrado em varias linhas por alguns modais, entao cada arquivo
    // e' lido inteiro e o trecho entre <DialogContent e o className e' casado
    // com [^<>] — mesma regra do comando de aceite do plano.
    const padrao = /<DialogContent\b(?:[^<>]|=>)*?className="[^"]*max-w-/;
    const achados: string[] = [];
    const varrer = async (pasta: string) => {
      for (const entrada of await fs.readdir(pasta, { withFileTypes: true })) {
        const caminho = path.join(pasta, entrada.name);
        if (entrada.isDirectory()) {
          if (entrada.name === "ui") continue;
          await varrer(caminho);
          continue;
        }
        if (!/\.tsx?$/.test(entrada.name)) continue;
        if (/\.(test|stories)\.tsx?$/.test(entrada.name)) continue;
        const texto = await fs.readFile(caminho, "utf8");
        if (padrao.test(texto)) achados.push(path.relative(raiz, caminho));
      }
    };
    for (const pasta of pastas) await varrer(pasta);

    expect(achados).toEqual([]);
  });

  it("DialogContent nao aceita mais overflow-y-auto nem max-h pelo className das telas", async () => {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const raiz = path.resolve(__dirname, "..", "..");
    const pastas = [path.join(raiz, "src", "components"), path.join(raiz, "src", "pages")];
    const padrao = /<DialogContent\b(?:[^<>]|=>)*?className="[^"]*(overflow-y-auto|max-h-)/;
    const achados: string[] = [];
    const varrer = async (pasta: string) => {
      for (const entrada of await fs.readdir(pasta, { withFileTypes: true })) {
        const caminho = path.join(pasta, entrada.name);
        if (entrada.isDirectory()) {
          if (entrada.name === "ui") continue;
          await varrer(caminho);
          continue;
        }
        if (!/\.tsx?$/.test(entrada.name)) continue;
        if (/\.(test|stories)\.tsx?$/.test(entrada.name)) continue;
        const texto = await fs.readFile(caminho, "utf8");
        if (padrao.test(texto)) achados.push(path.relative(raiz, caminho));
      }
    };
    for (const pasta of pastas) await varrer(pasta);
    expect(achados).toEqual([]);
  });
});