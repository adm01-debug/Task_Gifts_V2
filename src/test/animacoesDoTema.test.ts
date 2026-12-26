import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";

const CONFIG = readFileSync("tailwind.config.ts", "utf8");
const CSS = readFileSync("src/index.css", "utf8");

// animate-in/out vem do plugin tailwindcss-animate, nao do tema do projeto.
const NATIVAS = new Set([
  "animate-none",
  "animate-spin",
  "animate-ping",
  "animate-pulse",
  "animate-bounce",
  "animate-in",
  "animate-out",
]);
const ESCALA_DE_DURACAO = new Set(["0.2s", "0.4s", "2s"]);

function animacoesDoTema(): string[] {
  const ini = CONFIG.indexOf("      animation: {");
  const fim = CONFIG.indexOf("      },", ini);
  return [...CONFIG.slice(ini, fim).matchAll(/"([a-z0-9-]+)":/g)].map((m) => m[1]);
}

function animacoesDoCss(): string[] {
  const blocos = CSS.match(/\.animate-[a-z0-9-]+|\.(?:slide|fade|scale)-in-[a-z]+/g) ?? [];
  return [...new Set(blocos.map((b) => b.replace(/^\./, "")))].map((c) => (c.startsWith("animate-") ? c.slice(8) : c));
}

function usosNoCodigo(): { classe: string; arquivo: string }[] {
  const saida = execSync('grep -rnoE "animate-[a-z0-9-]+" src --include=*.tsx --include=*.ts || true', {
    encoding: "utf8",
  });
  return saida
    .split("\n")
    .filter(Boolean)
    .map((linha) => {
      const [arquivo, , classe] = linha.split(":");
      return { classe, arquivo };
    })
    .filter((u) => !u.arquivo.startsWith("src/stories"));
}

describe("animacoes do tema", () => {
  const tema = animacoesDoTema();
  const css = animacoesDoCss();
  const usos = usosNoCodigo();
  const todas = [...tema, ...css];

  it("declara poucas animacoes, sem repetir a mesma ideia", () => {
    expect(tema.length).toBeGreaterThan(0);
    expect(tema.length).toBeLessThanOrEqual(10);
  });

  it("nao deixa animacao declarada sem uso no produto", () => {
    const semUso = todas.filter((nome) => !usos.some((u) => u.classe === `animate-${nome}`));
    expect(semUso).toEqual([]);
  });

  it("nao usa animacao que o projeto nao declara", () => {
    const faltando = usos.filter((u) => {
      if (NATIVAS.has(u.classe)) return false;
      return !todas.some((nome) => u.classe === `animate-${nome}`);
    });
    expect(faltando).toEqual([]);
  });

  it("usa uma unica escala de duracao no tema", () => {
    const bloco = CONFIG.slice(CONFIG.indexOf("      animation: {"), CONFIG.indexOf("      },", CONFIG.indexOf("      animation: {")));
    const fora = [...bloco.matchAll(/(\d+(?:\.\d+)?s)/g)].map((m) => m[1]).filter((d) => !ESCALA_DE_DURACAO.has(d));
    expect(fora).toEqual([]);
  });
});
