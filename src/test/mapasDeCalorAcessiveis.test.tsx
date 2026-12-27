import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import { describe, expect, it, vi } from "vitest";
import { ActivityHeatmap } from "@/components/ActivityHeatmap";
import { ComboHistory } from "@/components/ComboHistory";
import { AlertHeatmap } from "@/components/security/AlertHeatmap";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: async () => ({
      data: [
        { dow: 1, hour: 9, total: 3, critical_count: 1, high_count: 2 },
        { dow: 2, hour: 14, total: 5, critical_count: 0, high_count: 0 },
      ],
      error: null,
    }),
  },
}));
vi.mock("@/hooks/useCombo", () => ({ useComboHistory: () => ({ data: [], isLoading: false }) }));

describe("mapas de calor e gráficos com alternativa textual", () => {
  it("atividade anual tem nome, resumo e tabela dos dias com atividade", () => {
    const ontem = subDays(new Date(), 1);
    render(<ActivityHeatmap data={[{ date: `${format(ontem, "yyyy-MM-dd")}T12:00:00`, count: 4 }]} />);
    expect(screen.getByRole("figure", { name: "Atividade Anual" })).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /^Gráfico: Atividade Anual\. 4 atividades em 1 dias\. Melhor dia: 4\./ }),
    ).toBeInTheDocument();
    const tabela = screen.getByRole("table", { name: "Dados do gráfico: Atividade Anual" });
    expect(within(tabela).getByRole("row", { name: `${format(ontem, "dd/MM/yyyy")} 4` })).toBeInTheDocument();
  });

  it("alertas tem nome, resumo com pico e tabela por dia e hora", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AlertHeatmap />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByRole("img", {
        name: "Gráfico: Heatmap de Alertas — últimos 30 dias. 8 alerta(s), 1 crítico(s). Pico: Ter 14h, com 5.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "Seg 09h 3 1 2" })).toBeInTheDocument();
  });

  it("o histórico de combos mantém uma caixa para a margem do cartão", () => {
    render(<ComboHistory />);
    const figura = screen.getByRole("figure", { name: "Histórico de combos" });
    // `contents` não recebe margem: o filho do space-y-4 tem que ser outra caixa.
    expect(figura.parentElement).not.toHaveClass("space-y-4");
    expect(figura.parentElement?.parentElement).toHaveClass("space-y-4");
  });
});
