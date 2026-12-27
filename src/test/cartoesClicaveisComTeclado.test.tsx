import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { PositionsList } from "@/components/succession/PositionsList";
import type { CriticalPosition } from "@/services/successionService";

/**
 * Cartão clicável tem que ser botão.
 *
 * `Card` e `motion.div` são `div` puras: sem `role`, sem `tabIndex` e sem
 * `onKeyDown`, um `onClick` nelas só responde a mouse. Nos dois casos abaixo o
 * clique era o ÚNICO caminho para a informação, e não havia nada focável dentro
 * do cartão — quem navega por teclado via a lista e não abria nada.
 * WCAG 2.1.1 (teclado) e 4.1.2 (nome, função, valor).
 */

const posicoes: CriticalPosition[] = [
  {
    id: "pos-1",
    title: "Gerente de Operações",
    department: "Operações",
    importance: "critical",
    riskLevel: "critical",
    successorCount: 0,
    readyNowCount: 0,
    readySoonCount: 0,
    currentHolder: { userId: "u1", name: "Ana", tenure: 7, retirementRisk: "high" },
  },
  {
    id: "pos-2",
    title: "Coordenador de Vendas",
    department: "Comercial",
    importance: "high",
    riskLevel: "covered",
    successorCount: 2,
    readyNowCount: 1,
    readySoonCount: 1,
  },
];

/** O componente recebe cor e ícone de risco de fora (SuccessionPanel). */
const aparencia = {
  getRiskColor: () => "text-destructive",
  getRiskIcon: () => null,
};

describe("sucessão: cartão de posição crítica abre pelo teclado", () => {
  it("cada posição é um botão com nome acessível próprio", () => {
    render(<PositionsList positions={posicoes} onViewPlan={vi.fn()} {...aparencia} />);

    expect(
      screen.getByRole("button", { name: /Ver plano de sucessao de Gerente de Operações/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Ver plano de sucessao de Coordenador de Vendas/i }),
    ).toBeInTheDocument();
  });

  it("Enter e Espaço abrem o plano — não só o clique", async () => {
    const abrir = vi.fn();
    const usuario = userEvent.setup();
    render(<PositionsList positions={posicoes} onViewPlan={abrir} {...aparencia} />);

    const botao = screen.getByRole("button", {
      name: /Ver plano de sucessao de Gerente de Operações/i,
    });

    botao.focus();
    expect(document.activeElement).toBe(botao);

    await usuario.keyboard("{Enter}");
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir.mock.calls[0][0]).toMatchObject({ id: "pos-1" });

    await usuario.keyboard(" ");
    expect(abrir).toHaveBeenCalledTimes(2);
  });

  it("a seta decorativa não é anunciada", () => {
    const { container } = render(<PositionsList positions={posicoes} onViewPlan={vi.fn()} {...aparencia} />);

    const setas = container.querySelectorAll(".lucide-chevron-right");
    expect(setas.length).toBeGreaterThan(0);
    setas.forEach((seta) => expect(seta.getAttribute("aria-hidden")).toBe("true"));
  });
});

/**
 * Matriz 9-Box: as nove células também eram `div` com `onClick`.
 *
 * O clique abre o diálogo com quem está no quadrante — único caminho. Quadrante
 * vazio (o caso comum, são nove) não tinha nem um avatar focável dentro, então
 * ficava 100% inalcançável por teclado.
 */
vi.mock("@/hooks/useNineBox", () => ({
  useNineBoxEvaluations: () => ({
    data: [
      {
        id: "av-1",
        user_id: "u1",
        box_position: 9,
        performance_score: 90,
        potential_score: 95,
      },
    ],
  }),
  useNineBoxPeriods: () => ({ data: [] }),
  useNineBoxDistribution: () => ({ data: [] }),
}));
vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [{ id: "u1", display_name: "Ana Paula", avatar_url: null }] }),
}));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));

describe("9-Box: os nove quadrantes abrem pelo teclado", () => {
  it("cada quadrante é um botão que diz quantas pessoas tem", async () => {
    const { NineBoxMatrix } = await import("@/components/admin/NineBoxMatrix");
    render(<NineBoxMatrix />);

    // Quadrante com gente: conta e nomeia quem está dentro.
    const comGente = screen.getByRole("button", { name: /1 pessoa \(Ana Paula\)/i });
    expect(comGente).toBeInTheDocument();

    // Quadrante vazio: antes não havia NADA focável aqui.
    const vazios = screen
      .getAllByRole("button")
      .filter((b) => /0 pessoas/i.test(b.getAttribute("aria-label") ?? ""));
    expect(vazios).toHaveLength(8);

    comGente.focus();
    expect(document.activeElement).toBe(comGente);
  });

  it("o avatar não vira botão dentro de botão", async () => {
    const { NineBoxMatrix } = await import("@/components/admin/NineBoxMatrix");
    const { container } = render(<NineBoxMatrix />);

    const celula = screen.getByRole("button", { name: /1 pessoa \(Ana Paula\)/i });
    expect(celula.querySelector("button")).toBeNull();
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(0);
  });
});
