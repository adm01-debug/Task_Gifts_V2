import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

/** E114 — placar da guerra e batalha do chefão sobem para o topo. */
describe("E114 — guerra e chefão no topo", () => {
  const guerra = ler("src/pages/DepartmentWarPage.tsx");
  const chefe = ler("src/pages/BossBattlePage.tsx");

  it("as duas páginas usam o contêiner de largura cheia", () => {
    for (const fonte of [guerra, chefe]) {
      expect(fonte).toContain('from "@/components/navigation/PageContainer"');
      expect(fonte).toMatch(/<PageContainer[\s>]/);
    }
  });

  it("as métricas cabem em duas colunas no celular", () => {
    for (const fonte of [guerra, chefe]) {
      expect(fonte).not.toContain("grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4");
      expect(fonte).toMatch(/grid grid-cols-2 gap-3 lg:grid-cols-4/);
    }
  });

  it("os números das métricas usam o token de bloco", () => {
    expect(guerra).toContain("text-bloco font-semibold tabular-nums");
    expect(chefe).toContain("text-bloco font-semibold tabular-nums");
  });

  it("o placar aparece antes da faixa de ações administrativas", () => {
    const placar = guerra.indexOf("Placar");
    const encerrar = guerra.indexOf("Encerrar e premiar");
    expect(placar).toBeGreaterThan(-1);
    expect(encerrar).toBeGreaterThan(placar);
  });

  it("encerrar a guerra é uma ação secundária", () => {
    const trecho = guerra.slice(Math.max(0, guerra.indexOf("Encerrar e premiar") - 900));
    expect(trecho).toContain('variant="outline"');
  });

  it("o colaborador e os golpes ficam lado a lado, e as fontes de dano depois", () => {
    expect(chefe).toContain("grid grid-cols-1 items-start gap-4 lg:grid-cols-2");
    const contribuidores = chefe.indexOf("<BossContributorsCard");
    const golpes = chefe.indexOf("Meus golpes recentes");
    const fontes = chefe.lastIndexOf("<BossDamageSourcesCard");
    expect(contribuidores).toBeGreaterThan(-1);
    expect(golpes).toBeGreaterThan(contribuidores);
    expect(fontes).toBeGreaterThan(golpes);
  });

  it("o dano aparece em português, não em HP", () => {
    expect(chefe).not.toContain('} HP');
    expect(chefe).toContain('} de vida');
  });
});