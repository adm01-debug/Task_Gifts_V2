import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Etapa 188: trava a classe de bug "feature inalcancavel / link morto".
 *
 * Toda rota de App.tsx ja tem manifesto (manifestoRotas.test.ts). Aqui o lado
 * oposto: destino estatico escrito no codigo (to="/x", navigate("/x"), path:
 * "/x") precisa casar com uma rota registrada. Destinos montados por template
 * com variavel interpolar escapam do regex e ficam fora por desenho.
 */

const RAIZ = process.cwd();
const app = fs.readFileSync(path.join(RAIZ, "src/App.tsx"), "utf-8");
const rotas = [...app.matchAll(/path="([^"]+)"/g)].map((m) => m[1]).filter((p) => p !== "*");

function arquivos(dirRel: string): string[] {
  const dir = path.join(RAIZ, dirRel);
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dirRel, e.name);
    if (e.isDirectory()) {
      if (["test", "stories", "__mocks__"].includes(e.name)) return [];
      return arquivos(rel);
    }
    return /\.(ts|tsx)$/.test(e.name) ? [rel] : [];
  });
}

/** Converte uma rota do router em regex de caminho concreto. */
function rotaParaRegex(rota: string) {
  const escapada = rota
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/:[A-Za-z0-9_]+/g, "[^/]+");
  return new RegExp(`^${escapada}/?$`);
}

const regexes = rotas.map((r) => ({ rota: r, regex: rotaParaRegex(r) }));

function rotaExiste(destino: string) {
  const semQuery = destino.split(/[?#]/)[0] || "/";
  const normalizado = semQuery.length > 1 ? semQuery.replace(/\/$/, "") : semQuery;
  return regexes.some(({ regex }) => regex.test(normalizado));
}

const PADROES = [
  /\bto=["'](\/[^"'$`]*)/g,
  /\bnavigate\(\s*["'`](\/[^"'`$]*)/g,
  /\bpath:\s*["'](\/[^"'$`]*)/g,
];

/**
 * Destino que termina em "/" e base de template (`/eventos/${id}`): o regex
 * corta antes de "$", entao o prefixo e aceito quando existe rota filha.
 */
function prefixoTemFilha(destino: string) {
  if (!destino.endsWith("/")) return false;
  const base = destino.replace(/\/$/, "");
  return rotas.some((r) => r.startsWith(base + "/"));
}

const ARQUIVOS_IGNORADOS = new Set<string>([
  // Navegacao de saida/interceptadores e o guarda de router.
  "src/lib/anuncioDeRota.ts",
]);

describe("integridade rota x menu (etapa 188)", () => {
  it("ha rotas registradas para comparar", () => {
    expect(rotas.length).toBeGreaterThan(50);
  });

  it("nenhum destino estatico aponta para rota inexistente", () => {
    const mortos: string[] = [];
    for (const rel of [...arquivos("src/components"), ...arquivos("src/hooks"), ...arquivos("src/lib")]) {
      if (ARQUIVOS_IGNORADOS.has(rel)) continue;
      const texto = fs.readFileSync(path.join(RAIZ, rel), "utf-8");
      for (const padrao of PADROES) {
        for (const achado of texto.matchAll(padrao)) {
          const destino = achado[1];
          if (!rotas.length) continue;
          if (!rotaExiste(destino) && !prefixoTemFilha(destino)) mortos.push(`${rel}: ${destino}`);
        }
      }
    }
    expect(mortos, `destinos sem rota registrada — corrigir o link ou registrar a rota:\n${mortos.join("\n")}`).toEqual([]);
  });

  it.each([
    ["/trails/abc-123", "/trails/:id"],
    ["/campanhas/42", "/campanhas/:id"],
    ["/admin/webhooks/new", "/admin/webhooks/new"],
  ])("o casador aceita %s (rota %s)", (destino, rota) => {
    expect(rotaParaRegex(rota).test(destino)).toBe(true);
  });

  it("o casador rejeita destino sem rota", () => {
    expect(rotaExiste("/rota-que-nao-existe")).toBe(false);
  });
});
