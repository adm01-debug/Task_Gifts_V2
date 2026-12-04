import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Etapa 62: chunk por rota em um mapa unico, prefetch por intencao nos menus
 * e pre-carga em ociosidade das 5 rotas mais usadas.
 */
const raiz = resolve(__dirname, "../..");
const ler = (rel: string) => readFileSync(resolve(raiz, rel), "utf8");

const pedidos = vi.hoisted(() => ({ lista: [] as string[] }));

vi.mock("../pages/Shop", () => {
  pedidos.lista.push("Shop");
  return { default: () => null };
});

describe("pre-carregamento por intencao (etapa 62)", () => {
  const mapa = ler("src/lib/routeChunks.ts");

  beforeEach(() => {
    pedidos.lista.length = 0;
  });

  it("o mapa cobre todas as rotas com chunk e aponta para paginas existentes", () => {
    const importadas = [...mapa.matchAll(/import\("\.\.\/pages\/([A-Za-z0-9_/]+)"\)/g)].map((m) => m[1]);
    expect(importadas.length).toBeGreaterThanOrEqual(80);
    for (const pagina of importadas) {
      expect(existsSync(resolve(raiz, `src/pages/${pagina}.tsx`)), pagina).toBe(true);
    }
    expect(mapa).toContain('"/loja"');
    expect(mapa).toContain('"/trails"');
    expect(mapa).toContain('"/feed"');
  });

  it("a sidebar e as barras mobile disparam prefetch no hover/foco/touch", () => {
    for (const arquivo of [
      "src/components/sidebar/SidebarNavGroup.tsx",
      "src/components/mobile/MobileBottomNav.tsx",
      "src/components/MobileDrawer.tsx",
    ]) {
      const codigo = ler(arquivo);
      expect(codigo, arquivo).toMatch(/prefetchRoute\(/);
      expect(codigo, arquivo).toMatch(/onPointerEnter/);
      expect(codigo, arquivo).toMatch(/onFocus/);
      expect(codigo, arquivo).toMatch(/onTouchStart/);
    }
  });

  it("o App pre-carrega as rotas mais usadas em ociosidade", () => {
    const app = ler("src/App.tsx");
    expect(app).toMatch(/prefetchEmOciosidade\(\)/);
    expect(mapa).toMatch(/requestIdleCallback/);
    expect(mapa).toMatch(/ROTAS_MAIS_USADAS = \["\/loja", "\/trails", "\/feed", "\/conquistas", "\/leagues"\]/);
  });

  it("prefetchRoute ignora rota desconhecida e baixa uma vez so", async () => {
    const { prefetchRoute } = await import("@/lib/routeChunks");
    prefetchRoute("/rota-que-nao-existe");
    prefetchRoute(null);
    prefetchRoute(undefined);
    expect(pedidos.lista).toEqual([]);

    prefetchRoute("/loja");
    prefetchRoute("/loja");
    await vi.waitFor(() => expect(pedidos.lista).toEqual(["Shop"]));
  });

  it("com saveData ligado nada e baixado", async () => {
    const { prefetchEmOciosidade } = await import("@/lib/routeChunks");
    Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true });
    prefetchEmOciosidade();
    await new Promise((r) => setTimeout(r, 30));
    expect(pedidos.lista).toEqual([]);
    delete (navigator as unknown as Record<string, unknown>).connection;
  });
});
