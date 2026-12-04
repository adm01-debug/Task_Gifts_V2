import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { rotuloDoMenu, rotasDaBarraInferior, encontrarRota } from "@/lib/routes";
import AppSource from "../App.tsx?raw";
import { mainNavItems } from "@/components/mobile/MobileBottomNav";

const RAIZ = process.cwd();
const rotas = () => [...AppSource.matchAll(/path="([^"]+)"/g)].map((m) => m[1]);

function ler(rel: string) {
  return fs.readFileSync(path.join(RAIZ, rel), "utf-8");
}

function arquivos(dirRel: string): string[] {
  const dir = path.join(RAIZ, dirRel);
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dirRel, e.name);
    if (e.isDirectory()) return arquivos(rel);
    return /\.(ts|tsx)$/.test(e.name) ? [rel] : [];
  });
}

describe("fonte única de nomes de tela (etapa 79)", () => {
  it("todo rótulo de menu sai do manifesto", () => {
    for (const caminho of rotas()) {
      const rotulo = rotuloDoMenu(caminho);
      expect(rotulo, `rota ${caminho} sem rótulo no manifesto`).toBeTruthy();
      expect(rotulo.length).toBeGreaterThan(0);
      if (encontrarRota(caminho)) {
        expect(encontrarRota(caminho)!.rota.label.length).toBeGreaterThan(0);
      }
    }
  });

  it("a barra inferior é derivada do manifesto", () => {
    const doManifesto = rotasDaBarraInferior().map((r) => r.path);
    expect(doManifesto.length).toBeGreaterThan(0);
    expect(mainNavItems.map((i) => i.path)).toEqual(doManifesto);
  });

  it("barra inferior tem no máximo 5 itens e nunca duplica rota", () => {
    const rotas = mainNavItems.map((i) => i.path);
    expect(rotas.length).toBeLessThanOrEqual(5);
    expect(new Set(rotas).size).toBe(rotas.length);
  });

  it("o manifesto cobre todas as telas do nav inferior com rótulo curto", () => {
    for (const item of rotasDaBarraInferior()) {
      expect(item.label).toBeTruthy();
      expect(encontrarRota(item.path)?.rota.bottomNav).toBe(true);
    }
  });

  it("nomes antigos não sobrevivem no código de UI", () => {
    const proibidos = ["Registro de Ponto", "Loja de Recompensas", "Pulse Surveys", "Quiz Diario"];
    const ofensores: string[] = [];
    for (const rel of [...arquivos("src/components"), ...arquivos("src/pages")]) {
      const txt = ler(rel);
      for (const p of proibidos) {
        if (txt.includes(`"${p}"`)) ofensores.push(`${rel}: ${p}`);
      }
    }
    expect(ofensores).toEqual([]);
  });
});
