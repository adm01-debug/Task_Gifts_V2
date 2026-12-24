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
    // E082: no celular o cabecalho encolheu para py-2, com as acoes na linha do titulo.
    expect(shell).toMatch(/isMobile\s*\?\s*"py-2/);
  });

  it("a barra do app e o cabecalho do fluxo mobile ficam fixos, sem depender um do outro", () => {
    expect(src("components/MobileHeader.tsx")).toContain('"fixed inset-x-0 top-0 z-40 w-full"');
    // O cabecalho do fluxo mobile agora mora no MobileHidingHeader (esconde ao rolar):
    // continua fixed, nunca sticky, porque a pagina pode empilhar o MobileHeader.
    expect(src("components/mobile/MobilePageLayout.tsx")).toContain('position="fixed"');
    expect(src("components/mobile/MobileHidingHeader.tsx")).toContain(
      'position === "fixed" ? "fixed inset-x-0 top-0" : "sticky top-0"'
    );
  });

  it("toda pagina que usa MobilePageLayout esconde o header do PageShell", () => {
    const paginas = ["ActionPlans", "Announcements", "Attendance", "Checkins", "ClimateDiagnostics",
      "ClimateSurveyAdmin", "ClimateSurveys", "ContinuousEngagement", "Leagues", "Nr1Risks",
      "OpinionChannel", "PersonalStats", "Profile", "SocialFeed", "Surveys"];
    // E097 devolveu o titulo a Leagues, que nunca usou MobilePageLayout.
    // E112 aceita a flag condicional (hideHeader={isMobile}): no celular o
    // titulo vem do MobilePageLayout e, no computador, do PageShell.
    const semFlag = paginas
      .filter((nome) => src(`pages/${nome}.tsx`).includes("MobilePageLayout"))
      .filter(
        (nome) =>
          !/<PageShell[\s\S]{0,400}?hideHeader(?:=\{?isMobile\}?|\s|>)/.test(src(`pages/${nome}.tsx`))
      );
    expect(semFlag, "pagina com MobilePageLayout empilhando dois titulos").toEqual([]);
  });

  it("a copy decorativa nao volta ao header", () => {
    const shell = src("components/navigation/PageShell.tsx");
    expect(shell).not.toContain("Protocolo de Treinamento Elite");
    expect(shell).not.toContain("Visualizando {title}");
  });
});

describe("cabecalho denso no desktop (etapa 106)", () => {
  it("encolhe ao rolar e volta ao topo com o titulo completo", () => {
    const shell = src("components/navigation/PageShell.tsx");
    expect(shell).toContain("IntersectionObserver");
    expect(shell).toMatch(/compacto\s*\?\s*"text-xl truncate"/);
    expect(shell).toContain("data-compacto");
    expect(shell, "transicao sem respeitar prefers-reduced-motion").toContain("motion-reduce:transition-none");
  });

  it("aceita a densidade compacta para telas de admin", () => {
    expect(src("components/navigation/PageShell.tsx")).toContain('density === "compact"');
  });

  it("links de ancora param abaixo do cabecalho fixo", () => {
    const css = readFileSync(path.resolve(process.cwd(), "src/index.css"), "utf8");
    expect(css).toMatch(/\[id\]\s*\{\s*scroll-margin-top:\s*5rem;/);
  });
});
