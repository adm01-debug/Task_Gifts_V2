import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

describe("Tela inicial chamada de Início (etapa 128)", () => {
  it("o manifesto da rota raiz usa Início", () => {
    expect(ler("src/lib/routes.ts")).toContain('"/": { label: "Início"');
  });

  it("o título de SEO da raiz é Início", () => {
    expect(ler("src/hooks/useSEO.ts")).toMatch(/'\/': \{\s*\n\s*title: 'Início',/);
  });

  it("Index usa Início no título da página e no h1 acessível", () => {
    const s = ler("src/pages/Index.tsx");
    expect(s).toContain('title="Início"');
    expect(s).toContain('<h1 className="sr-only">Início</h1>');
  });

  it("os botões de voltar dizem Ir para o início", () => {
    for (const p of ["src/components/IpAccessGuard.tsx", "src/components/rbac/ProtectedRoute.tsx", "src/pages/NotFound.tsx"]) {
      const s = ler(p);
      expect(s).toContain('homeLabel="Ir para o início"');
      expect(s).not.toContain("Ir para o Dashboard");
    }
  });

  it("o tour fala da tela inicial, sem Dashboard", () => {
    const s = ler("src/components/onboarding/tours/dashboardTour.ts");
    expect(s).toContain('name: "Tour da tela inicial"');
    expect(s).toContain('title: "Boas-vindas ao Task Gifts"');
    expect(s).not.toMatch(/Dashboard/);
  });

  it("o cabeçalho do topo escreve Início", () => {
    expect(ler("src/components/dashboard/DashboardHeader.tsx")).toMatch(/leading-none">\s*\n\s*Início\s*\n/);
  });
});
