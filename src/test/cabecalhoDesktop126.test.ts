import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 126: telas que escondiam o cabecalho do PageShell ficavam sem h1 no
 * computador (o titulo so existia no MobileHeader). Agora a flag e condicional:
 * esconde no celular, onde o MobilePageLayout ja mostra o titulo, e aparece no
 * computador com h1, Voltar e trilha.
 */
const src = (arquivo: string) => readFileSync(path.resolve(process.cwd(), "src", "pages", arquivo), "utf8");

const TELAS = [
  "ActionPlans", "Attendance", "Checkins", "ClimateDiagnostics", "ClimateSurveyAdmin",
  "ClimateSurveys", "ContinuousEngagement", "Nr1Risks", "OpinionChannel", "Profile",
];

describe("etapa 126 - titulo da pagina no computador", () => {
  it.each(TELAS)("%s esconde o cabecalho so no celular", (nome) => {
    const texto = src(`${nome}.tsx`);
    expect(texto).toMatch(/hideHeader=\{isMobile\}/);
    expect(texto, "hideHeader incondicional deixa a tela sem h1 no computador").not.toMatch(/hideHeader\s*>/);
    expect(texto).toContain("const isMobile = useIsMobile();");
  });

  // PersonalStats nao usa MobilePageLayout: escondendo o cabecalho no celular,
  // o h1 tem de vir da propria pagina. O MobileHeader nao serve enquanto o sino
  // dele assinar o mesmo canal da barra inferior (a tela cai em erro).
  it("PersonalStats tem h1 proprio no celular e o do cabecalho no computador", () => {
    const texto = src("PersonalStats.tsx");
    expect(texto).toMatch(/hideHeader=\{isMobile\}/);
    expect(texto).toMatch(/\{isMobile && <h1[^>]*>Estatísticas<\/h1>\}/);
  });

  it("PersonalStats nao repete o titulo dentro do conteudo", () => {
    expect(src("PersonalStats.tsx")).not.toContain("Estatísticas pessoais");
  });

  it("ClimateSurveyAdmin tem um Voltar so, com destino de clima", () => {
    const texto = src("ClimateSurveyAdmin.tsx");
    expect(texto).toContain('backFallback="/clima"');
    expect(texto).not.toContain('label="Area do colaborador"');
  });
});
