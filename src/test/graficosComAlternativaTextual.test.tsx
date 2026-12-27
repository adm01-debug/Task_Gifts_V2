import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AttendanceCharts } from "@/components/attendance/AttendanceCharts";
import { GraficoAcessivel } from "@/components/ui/dados-do-grafico";

/** PLANO-190 etapa 110: o SVG do gráfico não diz os valores ao leitor de tela. */
describe("alternativa textual dos gráficos", () => {
  it("cada gráfico de presença tem nome, resumo e tabela com os mesmos valores", () => {
    render(
      <AttendanceCharts
        weeklyTrendData={[
          { week: "Sem 1", rate: 80, punctual: 4, total: 5 },
          { week: "Sem 2", rate: 60, punctual: 3, total: 5 },
        ]}
        checkInTimesData={[{ day: "seg", time: 485, displayTime: "8:05", isPunctual: true }]}
        targetMinutes={480}
      />,
    );
    expect(screen.getByRole("figure", { name: "Tendência semanal" })).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: /^Gráfico: Tendência semanal\. 2 itens\. Pontualidade \(%\): mínimo 60 em Sem 2, máximo 80 em Sem 1\./,
      }),
    ).toBeInTheDocument();
    const semana = screen.getByRole("table", { name: "Dados do gráfico: Tendência semanal" });
    expect(within(semana).getByRole("row", { name: "Sem 1 80 4 5" })).toBeInTheDocument();
    const horarios = screen.getByRole("table", { name: "Dados do gráfico: Horários de check-in (últimos 7 dias)" });
    expect(within(horarios).getByRole("row", { name: "seg 8:05" })).toBeInTheDocument();
    // Série só de texto também entra no resumo, com os valores.
    expect(
      screen.getByRole("img", { name: "Gráfico: Horários de check-in (últimos 7 dias). 1 item. Check-in: 8:05 em seg." }),
    ).toBeInTheDocument();
  });

  it("sem dados não cria tabela vazia, e valor ausente não vira zero", () => {
    const series = [{ chave: "v", nome: "Valor" }];
    const { rerender } = render(
      <GraficoAcessivel titulo="X" dados={[]} rotulo="d" series={series}><div /></GraficoAcessivel>,
    );
    expect(screen.getByRole("img", { name: "Gráfico: X. Sem dados." })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    rerender(
      <GraficoAcessivel titulo="X" dados={[{ d: "seg", v: null }]} rotulo="d" series={series}><div /></GraficoAcessivel>,
    );
    expect(screen.getByRole("img", { name: "Gráfico: X. 1 item." })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "seg sem dados" })).toBeInTheDocument();
  });

  it("todo gráfico do app está dentro do invólucro acessível", () => {
    const arquivos = (dir: string): string[] =>
      readdirSync(path.join(process.cwd(), dir), { withFileTypes: true }).flatMap((e) => {
        const rel = `${dir}/${e.name}`;
        return e.isDirectory() ? arquivos(rel) : rel.endsWith(".tsx") ? [rel] : [];
      });
    // O minigráfico do relatório mensal é decorativo (aria-hidden) e repete o número do cartão.
    const decorativos = new Set(["src/pages/ExecutiveMonthlyReport.tsx"]);
    // PENDENTES (ainda sem o invólucro): arquivos em PRs abertas, fora do alcance aqui.
    const pendentes = new Set([
      "src/pages/IncidentMetrics.tsx",
      "src/pages/PersonalStats.tsx",
      "src/components/bi/BIDepartmentsTab.tsx",
    ]);
    const semInvolucro = [...arquivos("src/pages"), ...arquivos("src/components")]
      .filter((rel) => !rel.startsWith("src/components/ui/") && !decorativos.has(rel) && !pendentes.has(rel))
      .filter((rel) => {
        const fonte = readFileSync(path.join(process.cwd(), rel), "utf8");
        const foraDoInvolucro = fonte.replace(/<GraficoAcessivel\b[\s\S]*?<\/GraficoAcessivel>/g, "");
        return /<(ResponsiveContainer|ChartContainer)\b/.test(foraDoInvolucro);
      });
    expect(semInvolucro).toEqual([]);
  });
});
