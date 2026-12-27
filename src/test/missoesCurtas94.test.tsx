import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import fs from "node:fs";
import path from "node:path";
import MinhasMissoes from "@/pages/MinhasMissoes";

/**
 * E094 do PLANO-150: a missao concluida repetia todas as etapas (450-480 px
 * por card) e etapa pendente usava o mesmo icone de etapa feita. O que se
 * garante aqui e' o que a pessoa ve, nao a classe.
 */

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const estado = vi.hoisted(() => ({
  lista: [] as Record<string, unknown>[],
  etapas: [
    { id: "s1", title: "Ler o material", order_index: 0 },
    { id: "s2", title: "Assistir à aula", order_index: 1 },
    { id: "s3", title: "Fazer o exercício", order_index: 2 },
  ],
}));

vi.mock("@/components/navigation", () => ({
  PageShell: ({ children, title }: { children: ReactNode; title: string }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

vi.mock("@/components/navigation/PageContainer", () => ({
  PageContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/hooks/useQuests", () => ({
  useMyAssignments: () => ({ data: estado.lista, isLoading: false, isError: false, refetch: vi.fn() }),
  useQuest: () => ({ data: { id: "q1", title: "Trilha de vendas", description: "Leia e pratique", icon: "🎯" } }),
  useQuestSteps: () => ({ data: estado.etapas }),
  useUpdateQuestProgress: () => ({ mutate: vi.fn(), isPending: false }),
  useCompleteQuest: () => ({ mutate: vi.fn(), isPending: false }),
}));

function atribuicao(overrides: Record<string, unknown> = {}) {
  return {
    id: "a1",
    quest_id: "q1",
    current_step: 1,
    completed_at: null,
    points_awarded: 40,
    ...overrides,
  };
}

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <MinhasMissoes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("E094 missoes mais curtas", () => {
  it("missao em andamento lista as etapas, com circulo vazio nas pendentes", () => {
    estado.lista = [atribuicao()];
    const { container } = montar();
    expect(screen.getByText("Ler o material")).toBeTruthy();
    const itens = Array.from(container.querySelectorAll("ol > li"));
    expect(itens.length).toBe(3);
    expect(itens[0].querySelector("svg.lucide-circle-check")).not.toBeNull();
    expect(itens[2].querySelector("svg.lucide-circle")).not.toBeNull();
  });

  it("missao concluida nao repete a lista de etapas", () => {
    estado.lista = [atribuicao({ current_step: 3, completed_at: "2026-12-01T12:00:00.000Z" })];
    const { container } = montar();
    expect(screen.getByText("Trilha de vendas")).toBeTruthy();
    expect(container.querySelector("ol")).toBeNull();
  });

  it("a pagina abre com a largura padrao", () => {
    const fonte = fs.readFileSync(
      path.join(path.resolve(__dirname, "..", ".."), "src/pages/MinhasMissoes.tsx"),
      "utf8",
    );
    expect(fonte).toContain('<PageContainer largura="padrao">');
    expect(fonte).toContain('{!concluida && total > 0 && (');
  });
});