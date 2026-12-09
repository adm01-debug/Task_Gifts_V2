import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ler = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf8");

/**
 * O rodapé e o cabeçalho do dashboard exibiam números inventados como se fossem
 * telemetria real: "Latency: 12ms", "Security: Max", "Systems online" e
 * "Engine v4.2.0" fixos no rodapé; `streak={7}` fixo no cabeçalho.
 */
describe("dashboard sem telemetria fabricada", () => {
  it("o rodapé não inventa latência, segurança nem versão", () => {
    const fonte = ler("src/components/dashboard/DashboardFooter.tsx");
    expect(fonte).not.toContain("Latency: 12ms");
    expect(fonte).not.toContain("Security: Max");
    expect(fonte).not.toContain("Engine v4.2.0");
    expect(fonte).toContain("VITE_APP_VERSION");
  });

  it("o cabeçalho usa o streak do perfil atual", () => {
    const fonte = ler("src/components/dashboard/DashboardHeader.tsx");
    expect(fonte).not.toContain("streak={7}");
    expect(fonte).toContain("perfilAtual?.streak");
  });
});

describe("dashboard executivo sem números financeiros inventados", () => {
  it("não deriva ROI, custo por contratação nem turnover de fórmula fixa", () => {
    const fonte = ler("src/pages/ExecutiveDashboard.tsx");
    expect(fonte).not.toContain("100 + engagementScore");
    expect(fonte).not.toContain("trainingCompletionRate || 0) * 500");
    expect(fonte).not.toContain("punctualityRate || 0) * 300");
    expect(fonte).toContain("roiGamification: { value: null as number | null");
    expect(fonte).toContain("turnoverCostSaved: { value: null as number | null");
  });

  it("não usa altura aleatória no skeleton do gráfico", () => {
    expect(ler("src/pages/ExecutiveDashboard.tsx")).not.toContain("Math.random()");
  });
});

describe("seletor de período do BI", () => {
  it("filtra a evolução mensal pelo período escolhido", () => {
    const fonte = ler("src/pages/BIDashboard.tsx");
    expect(fonte).toContain(".slice(-periodoSelecionado.meses)");
    expect(fonte).not.toContain('useState("30d")');
    expect(fonte).toContain('periodoLabel={periodoSelecionado.label');
  });
});

describe("radar de departamentos do BI", () => {
  it("usa apenas medidas que a fonte entrega, sem dimensão inventada", () => {
    const fonte = ler("src/pages/BIDashboard.tsx");
    expect(fonte).not.toContain("(d.xpTotal / 10) + 40");
    expect(fonte).not.toContain("(d.quests * 5) + 30");
    expect(fonte).not.toContain("(d.nivelMedio * 10) + 10");
    expect(fonte).toContain("questsPorColaborador");
    expect(fonte).toContain("xpPorColaborador");
  });
});
