import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * PLANO-190 etapas 138 e 145. O jsdom nao calcula layout, entao estas guardas
 * leem as classes que decidem a quebra de linha.
 */
const RAIZ = process.cwd();
const ler = (rel: string) => readFileSync(path.join(RAIZ, rel), "utf8");

const telas = (dir: string): string[] =>
  readdirSync(path.join(RAIZ, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    return e.isDirectory() ? telas(rel) : rel.endsWith(".tsx") ? [rel] : [];
  });

describe("etapa 138 - abas em grade com duas linhas no celular", () => {
  // A base de ui/tabs tem h-10 e rolagem: sem h-auto a segunda linha some.
  it("toda TabsList que quebra em mais de uma linha solta a altura", () => {
    const presas = [...telas("src/pages"), ...telas("src/components")].flatMap((rel) =>
      [...ler(rel).matchAll(/<TabsList className="([^"]*\bgrid-cols-2 [^"]*\bmd:grid-cols-4[^"]*)"/g)]
        .filter(([, classes]) => !/\bh-auto\b/.test(classes))
        .map(() => rel),
    );
    expect(presas).toEqual([]);
  });
});

describe("etapa 145 - filtros empilham em 360px", () => {
  it.each([
    ["DevelopmentPlanManager", 'placeholder="Buscar planos..."'],
    ["NineBoxMatrix", "value={selectedDepartment} onValueChange"],
    ["ENPSTrendChart", 'value={selectedDepartment || "todos"}'],
    ["PDIAlertsPanel", "value={severityFilter}"],
    ["AdminChangeHistory", "value={actionFilter}"],
  ])("%s: o container dos filtros empilha e quebra linha", (nome, filtro) => {
    const fonte = ler(`src/components/admin/${nome}.tsx`);
    const antes = fonte.slice(0, fonte.indexOf(filtro));
    const container = [...antes.matchAll(/<div className="(flex [^"]*\bgap-[23]\b[^"]*)">/g)].pop()?.[1];
    expect(container).toContain("flex-col sm:flex-row");
    expect(container).toContain("flex-wrap");
  });

  it("a busca dos planos ocupa a linha inteira no celular", () => {
    expect(ler("src/components/admin/DevelopmentPlanManager.tsx")).toContain('className="pl-10 w-full sm:w-[200px]"');
  });
});
