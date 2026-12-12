import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

type Linha = {
  fluxo: "resgate" | "ponto" | "kudos" | "trilha_modulo" | "missao_criar";
  iniciados: number;
  concluidos: number;
  falharam: number;
  conclusao: number | null;
  taxaDeErro: number | null;
  medianaSegundos: number | null;
};

const estado = vi.hoisted(() => ({
  dados: [] as Linha[],
  isLoading: false,
  isError: false,
  isFetching: false,
}));

vi.mock("@/hooks/useFlowFunnel", () => ({
  useFlowFunnel: () => ({
    data: estado.dados,
    isLoading: estado.isLoading,
    isError: estado.isError,
    isFetching: estado.isFetching,
    refetch: vi.fn(),
  }),
}));

import { FlowFunnelCard } from "@/components/analytics/FlowFunnelCard";

const linha = (fluxo: Linha["fluxo"], extra: Partial<Linha> = {}): Linha => ({
  fluxo,
  iniciados: 0,
  concluidos: 0,
  falharam: 0,
  conclusao: null,
  taxaDeErro: null,
  medianaSegundos: null,
  ...extra,
});

const montar = () =>
  render(
    <MemoryRouter>
      <FlowFunnelCard />
    </MemoryRouter>,
  );

describe("FlowFunnelCard (etapa 199)", () => {
  beforeEach(() => {
    estado.dados = [];
    estado.isLoading = false;
    estado.isError = false;
    estado.isFetching = false;
  });

  it("explica o vazio quando nenhum fluxo teve in\u00edcio no per\u00edodo", () => {
    estado.dados = [linha("resgate"), linha("ponto")];
    montar();
    expect(screen.getByText(/Nenhum percurso registrado no período/i)).toBeInTheDocument();
  });

  it("mostra 'amostra insuficiente' em vez de porcentagem inventada abaixo do m\u00ednimo", () => {
    estado.dados = [linha("resgate", { iniciados: 3, concluidos: 2, conclusao: null, taxaDeErro: null })];
    montar();
    expect(screen.getByText(/amostra insuficiente/i)).toBeInTheDocument();
    expect(screen.queryByText("67%")).not.toBeInTheDocument();
  });

  it("mostra conclus\u00e3o, erro e mediana quando a amostra basta", () => {
    estado.dados = [
      linha("resgate", { iniciados: 12, concluidos: 9, falharam: 1, conclusao: 75, taxaDeErro: 8, medianaSegundos: 42 }),
      linha("trilha_modulo", { iniciados: 6, concluidos: 3, falharam: 0, conclusao: 50, taxaDeErro: 0, medianaSegundos: 130 }),
    ];
    montar();
    expect(screen.getByText("Resgate de recompensa")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("8%")).toBeInTheDocument();
    expect(screen.getByText("42s")).toBeInTheDocument();
    expect(screen.getByText("2min 10s")).toBeInTheDocument();
  });

  it("oferece nova tentativa quando a leitura falha", () => {
    estado.isError = true;
    montar();
    expect(screen.getByText(/Não foi possível carregar o funil/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tentar novamente/i })).toBeInTheDocument();
  });
});
