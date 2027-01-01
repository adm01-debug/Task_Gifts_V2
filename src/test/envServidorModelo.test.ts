import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Modelo único das variáveis do servidor (E186).
 * O teste falha quando:
 *  - o código ganha um Deno.env.get("X") fora de supabase/functions/.env.example;
 *  - o modelo traz um nome com valor preenchido (não pode guardar segredo);
 *  - o modelo lista um nome que o código não lê mais.
 */
const RAIZ = path.resolve(__dirname, "..", "..");
const FUNCOES = path.join(RAIZ, "supabase", "functions");
const MODELO = path.join(FUNCOES, ".env.example");

function arquivosTs(dir: string, acc: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) arquivosTs(p, acc);
    else if (/\.ts$/.test(e.name)) acc.push(p);
  }
  return acc;
}

function nomesDoModelo(): Map<string, string> {
  const mapa = new Map<string, string>();
  for (const linha of fs.readFileSync(MODELO, "utf8").split(/\r?\n/)) {
    const m = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(linha);
    if (m) mapa.set(m[1], m[2]);
  }
  return mapa;
}

function nomesDoCodigo(): Set<string> {
  const nomes = new Set<string>();
  for (const f of arquivosTs(FUNCOES)) {
    if (f.endsWith("_test.ts")) continue;
    const texto = fs.readFileSync(f, "utf8");
    for (const m of texto.matchAll(/Deno\.env\.get\(\s*["']([A-Z][A-Z0-9_]*)["']\s*\)/g)) nomes.add(m[1]);
  }
  return nomes;
}

describe("modelo das variáveis do servidor (E186)", () => {
  it("todo Deno.env.get literal do código está no modelo", () => {
    const modelo = nomesDoModelo();
    const faltando = [...nomesDoCodigo()].filter((n) => !modelo.has(n)).sort();
    expect(faltando).toEqual([]);
  });

  it("o modelo não lista nome que o código não lê", () => {
    const codigo = nomesDoCodigo();
    const sobrando = [...nomesDoModelo().keys()].filter((n) => !codigo.has(n)).sort();
    expect(sobrando).toEqual([]);
  });

  it("nenhum nome do modelo tem valor preenchido", () => {
    const preenchidos = [...nomesDoModelo().entries()].filter(([, v]) => v.trim() !== "").map(([k]) => k);
    expect(preenchidos).toEqual([]);
  });

  it("o modelo existe e tem ao menos os 35 nomes lidos pelas funções", () => {
    expect(fs.existsSync(MODELO)).toBe(true);
    expect(nomesDoModelo().size).toBeGreaterThanOrEqual(35);
  });
});