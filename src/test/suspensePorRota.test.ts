import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guarda contra regressão do Suspense global.
 *
 * Todo <Route> de src/App.tsx aponta para um lazy(). Se o <Suspense> envolver
 * a cromia global junto com as rotas, a primeira visita a qualquer rota
 * suspende a árvore inteira e o fallback desmonta a barra inferior do mobile,
 * o indicador de offline, os skip links, a paleta de comandos e a própria
 * TopLoadingBar — que existe para mostrar progresso durante esse carregamento.
 * Nenhum desses componentes é lazy, então nada justifica estarem dentro dele.
 */
const raiz = resolve(__dirname, "../..");
const app = readFileSync(join(raiz, "src/App.tsx"), "utf8");

const CROMIA_GLOBAL = [
  "TopLoadingBar",
  "OfflineIndicator",
  "SkipLinks",
  "KeyboardShortcutsHelp",
  "CommandPalette",
  "FloatingCommandHint",
  "TourSpotlight",
  "TourLauncher",
  "MobileGlobalComponents",
];

/** O conteúdo entre <Suspense ...> e </Suspense>, sem comentários JSX. */
function dentroDoSuspense(): string {
  const fecha = app.lastIndexOf("</Suspense>");
  const abre = app.lastIndexOf("<Suspense", fecha);
  expect(abre).toBeGreaterThan(-1);
  expect(fecha).toBeGreaterThan(abre);
  return app
    .slice(app.indexOf(">", abre) + 1, fecha)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
}

describe("Suspense por rota em src/App.tsx", () => {
  it("há o Suspense da raiz e o de cada rota (etapa 60)", () => {
    // Raiz: cobre só o que não está em PageTransition. Por rota: o fallback
    // fica dentro da cromia, então a TopLoadingBar sobrevive à navegação.
    expect(app.match(/<Suspense/g)?.length).toBe(2);
    expect(app).toContain("<Suspense fallback={<FallbackDaRota />}>");
  });

  it("as rotas estão dentro do Suspense da raiz", () => {
    // O Suspense da raiz é o que envolve AnimatedRoutes (o outro é o da rota).
    expect(app).toMatch(/<Suspense fallback=\{<AppShellSkeleton \/>\}>\s*<AnimatedRoutes \/>\s*<\/Suspense>/);
  });

  it("nenhum componente da cromia global está dentro do Suspense", () => {
    const dentro = dentroDoSuspense();
    const vazados = CROMIA_GLOBAL.filter((c) => dentro.includes(`<${c} `) || dentro.includes(`<${c}/`));
    expect(vazados).toEqual([]);
  });

  it("a cromia global continua montada no App (não foi removida junto)", () => {
    for (const componente of CROMIA_GLOBAL) {
      expect(app).toContain(`<${componente} />`);
    }
  });
});
