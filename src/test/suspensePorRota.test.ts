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
  const abre = app.indexOf("<Suspense");
  const fecha = app.indexOf("</Suspense>");
  expect(abre).toBeGreaterThan(-1);
  expect(fecha).toBeGreaterThan(abre);
  return app
    .slice(app.indexOf(">", abre) + 1, fecha)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
}

describe("Suspense por rota em src/App.tsx", () => {
  it("há exatamente um Suspense no App", () => {
    expect(app.match(/<Suspense/g)?.length).toBe(1);
  });

  it("as rotas estão dentro do Suspense", () => {
    expect(dentroDoSuspense()).toContain("<AnimatedRoutes />");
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
