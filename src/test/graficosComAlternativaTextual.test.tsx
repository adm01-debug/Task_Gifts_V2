import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AttendanceCharts } from "@/components/attendance/AttendanceCharts";
import { DadosDoGrafico } from "@/components/ui/dados-do-grafico";

/** PLANO-190 etapa 110: o SVG do gráfico não diz os valores ao leitor de tela. */
describe("alternativa textual dos gráficos", () => {
  it("os gráficos de presença têm tabela com os mesmos valores", () => {
    render(
      <AttendanceCharts
        weeklyTrendData={[{ week: "Sem 1", rate: 80, punctual: 4, total: 5 }]}
        checkInTimesData={[{ day: "seg", time: 485, displayTime: "8:05", isPunctual: true }]}
        targetMinutes={480}
      />,
    );
    const semana = screen.getByRole("table", { name: "Dados do gráfico: Tendência semanal" });
    const linha = within(semana).getByRole("row", { name: "Sem 1 80 4 5" });
    expect(linha).toBeInTheDocument();
    const horarios = screen.getByRole("table", { name: "Dados do gráfico: Horários de check-in (últimos 7 dias)" });
    expect(within(horarios).getByRole("row", { name: "seg 8:05" })).toBeInTheDocument();
  });

  it("sem dados não cria tabela vazia, e valor ausente não vira zero", () => {
    const series = [{ chave: "v", nome: "Valor" }];
    const { rerender } = render(<DadosDoGrafico titulo="X" dados={[]} rotulo="d" series={series} />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    rerender(<DadosDoGrafico titulo="X" dados={[{ d: "seg", v: null }]} rotulo="d" series={series} />);
    expect(screen.getByRole("row", { name: "seg sem dados" })).toBeInTheDocument();
  });

  it("todo gráfico do app vem com a tabela", () => {
    const arquivos = (dir: string): string[] =>
      readdirSync(path.join(process.cwd(), dir), { withFileTypes: true }).flatMap((e) => {
        const rel = `${dir}/${e.name}`;
        return e.isDirectory() ? arquivos(rel) : rel.endsWith(".tsx") ? [rel] : [];
      });
    // O minigráfico do relatório mensal é decorativo (aria-hidden) e repete o número do cartão.
    const decorativos = new Set(["src/pages/ExecutiveMonthlyReport.tsx"]);
    const semTabela = [...arquivos("src/pages"), ...arquivos("src/components")]
      .filter((rel) => !rel.startsWith("src/components/ui/") && !decorativos.has(rel))
      .filter((rel) => {
        const fonte = readFileSync(path.join(process.cwd(), rel), "utf8");
        const embrulhados = fonte.match(/<ChartContainer\b/g)?.length ?? 0;
        const graficos = (fonte.match(/<ResponsiveContainer\b/g)?.length ?? 0) || embrulhados;
        return graficos > (fonte.match(/<DadosDoGrafico\b/g)?.length ?? 0);
      });
    expect(semTabela).toEqual([]);
  });
});
