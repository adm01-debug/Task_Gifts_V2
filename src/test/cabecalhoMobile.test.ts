import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 6 do plano de UX: no celular o topo mostrava ate 3 barras empilhadas
 * (MobileHeader, o header do PageShell e o cabecalho do MobilePageLayout).
 * Estas leituras travam o contrato que evita a volta do empilhamento.
 */
const src = (arquivo: string) => readFileSync(path.resolve(process.cwd(), "src", arquivo), "utf8");

describe("cabecalho no celular", () => {
  it("o header do PageShell so e sticky no desktop", () => {
    const shell = src("components/navigation/PageShell.tsx");
    const stickyNoHeader = shell
      .split("<header")
      .slice(1)
      .some((trecho) => /className=[\s\S]{0,400}?"sticky top-0/.test(trecho.split("</header>")[0]));
    expect(stickyNoHeader, "header do PageShell voltou a ser sticky no celular").toBe(false);
    expect(shell).toMatch(/isMobile\s*\?\s*"py-4/);
  });

  it("a barra do app e o cabecalho do fluxo mobile ficam fixos, sem depender um do outro", () => {
    expect(src("components/MobileHeader.tsx")).toContain('"fixed inset-x-0 top-0 z-40 w-full"');
    expect(src("components/mobile/MobilePageLayout.tsx")).toContain('"fixed inset-x-0 top-0 z-40 transition-all duration-300"');
  });

  it("toda pagina que usa MobilePageLayout esconde o header do PageShell", () => {
    const paginas = ["ActionPlans", "Announcements", "Attendance", "Checkins", "ClimateDiagnostics",
      "ClimateSurveyAdmin", "ClimateSurveys", "ContinuousEngagement", "DailyQuiz", "Leagues", "Nr1Risks",
      "OpinionChannel", "PersonalStats", "Profile", "SocialFeed", "Surveys"];
    const semFlag = paginas.filter((nome) => !/<PageShell[\s\S]{0,400}?hideHeader/.test(src(`pages/${nome}.tsx`)));
    expect(semFlag, "pagina com MobilePageLayout empilhando dois titulos").toEqual([]);
  });

  it("a copy decorativa nao volta ao header", () => {
    const shell = src("components/navigation/PageShell.tsx");
    expect(shell).not.toContain("Protocolo de Treinamento Elite");
    expect(shell).not.toContain("Visualizando {title}");
  });
});
