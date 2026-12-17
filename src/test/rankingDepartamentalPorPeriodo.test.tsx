import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * Contrato do painel de rankings: a lista sai do ranking DO PERÍODO devolvido
 * pelo servidor e o seletor de departamento / alternador semanal-mensal chegam
 * de fato à consulta. Antes o painel ordenava profiles por XP acumulado e os
 * dois controles não mudavam nada.
 */

interface Linha {
  user_id: string;
  department_id: string;
  period_start: string;
  period_end: string;
  total_score: number;
  rank_position: number;
  metrics: Record<string, number>;
}

const estado = {
  departamentos: [{ id: "d1", name: "Comercial" }],
  profiles: [
    { id: "u1", display_name: "Ana Souza", avatar_url: null, xp: 500, quests_completed: 3, streak: 2 },
    { id: "u2", display_name: "Bruno Lima", avatar_url: null, xp: 900, quests_completed: 1, streak: 1 },
  ],
  geral: [] as Linha[],
  porDepartamento: [] as Linha[],
};

const chamadas: [string, string][] = [];

vi.mock("@/hooks/useDepartments", () => ({
  useDepartments: () => ({ data: estado.departamentos, isLoading: false }),
}));

vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: estado.profiles, isLoading: false }),
}));

vi.mock("@/hooks/useMissions", () => ({
  useAllRankings: (periodo: string) => ({ data: estado.geral, isLoading: false, periodo }),
  useDepartmentRankings: (departamento: string, periodo: string) => {
    chamadas.push([departamento, periodo]);
    return { data: estado.porDepartamento, isLoading: false };
  },
}));

import DepartmentRankings from "@/components/DepartmentRankings";

const linha = (userId: string, score: number, rank: number): Linha => ({
  user_id: userId,
  department_id: "d1",
  period_start: "2026-12-07",
  period_end: "2026-12-13",
  total_score: score,
  rank_position: rank,
  metrics: { xp: score },
});

describe("DepartmentRankings por período", () => {
  beforeEach(() => {
    estado.geral = [];
    estado.porDepartamento = [];
    chamadas.length = 0;
  });

  it("lista na ordem de rank devolvida pelo servidor", () => {
    estado.geral = [linha("u2", 80, 1), linha("u1", 40, 2)];

    render(<DepartmentRankings />);

    const nomes = screen.getAllByRole("heading", { level: 4 }).map((el) => el.textContent);
    expect(nomes).toEqual(["Bruno Lima", "Ana Souza"]);
  });

  it("mostra estado vazio quando ninguém pontuou no período", () => {
    render(<DepartmentRankings />);

    expect(screen.getByText("Nenhum dado de ranking disponível")).toBeTruthy();
    expect(screen.getByText("Ninguém ganhou XP neste período ainda.")).toBeTruthy();
  });

  it("passa o departamento selecionado e o período para a consulta", () => {
    render(<DepartmentRankings />);

    expect(chamadas[0]).toEqual(["all", "weekly"]);
  });
});
