import { describe, expect, it } from "vitest";
import { matchRoutes } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Etapa 186: o Sentry nomeia a transacao casando a URL com as rotas que o
 * wrapper enxerga. Se o App perder o wrapper ou uma rota com parametro, o
 * painel volta a criar uma transacao por id (/trails/<uuid>).
 */
describe("etapa 186 - nome de transacao por padrao de rota", () => {
  const app = readFileSync(join(process.cwd(), "src/App.tsx"), "utf8");
  const caminhos = [...app.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]);
  const arvore = caminhos.map((path, i) => ({ id: `r${i}`, path }));

  function padraoDaUrl(url: string): string | undefined {
    return matchRoutes(arvore, url)?.[0]?.route.path;
  }

  it("App usa o wrapper do Sentry nas Routes", () => {
    expect(app).toContain("Sentry.wrapReactRouterRouting(Routes)");
    expect(app).toContain("<RotasBase");
  });

  it("uuid de rota real do App cai no padrao /trails/:id", () => {
    expect(padraoDaUrl("/trails/9f8e7d6c-1111-4222-8333-444455556666")).toBe("/trails/:id");
  });

  it("rota aninhada real do App usa o padrao com dois parametros", () => {
    expect(padraoDaUrl("/campanhas/123/ranking-equipes")).toBe("/campanhas/:id/ranking-equipes");
  });

  it("rota sem parametro continua igual", () => {
    expect(padraoDaUrl("/loja")).toBe("/loja");
  });

  it("nao sobra rota declarada sem casar com a arvore", () => {
    const comParametro = caminhos.filter((p) => p.includes(":"));
    expect(comParametro.length).toBeGreaterThan(5);
    for (const rota of comParametro) {
      const exemplo = rota.replace(/:[a-zA-Z]+/g, "123");
      expect(padraoDaUrl(exemplo)).toBe(rota);
    }
  });
});
