import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const templates = vi.hoisted(() => ({
  lista: [
    { id: "t1", title: "Vendas Q4", description: "Meta", goal_type: "team", priority: "high", xp_reward: 100, coin_reward: 50 },
    { id: "t2", title: "Atendimento", description: "Meta", goal_type: "personal", priority: "low", xp_reward: 80, coin_reward: 30 },
  ],
}));

const excluir = vi.hoisted(() => vi.fn((_id: string) => ({ error: null })));
const undo = vi.hoisted(() => ({ exibido: null as null | { message: string; onUndo: () => Promise<void> } }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: async () => ({ data: templates.lista, error: null }),
      }),
      delete: () => ({
        eq: async (_coluna: string, id: string) => {
          excluir(id);
          return { error: null };
        },
      }),
    }),
  },
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "admin" } }) }));

vi.mock("@/components/UndoToast", () => ({
  showUndoToast: (opcoes: { message: string; onUndo: () => Promise<void> }) => {
    undo.exibido = opcoes;
    return "id";
  },
}));

vi.mock("framer-motion", () => ({
  motion: new Proxy({}, { get: () => ({ children, ...resto }: { children?: ReactNode }) => <div>{children}</div> }),
}));

import { GoalsManager } from "@/components/admin/GoalsManager";

let ultimoQc: QueryClient | null = null;

function montar() {
  ultimoQc = null;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  ultimoQc = qc;
  return render(
    <QueryClientProvider client={qc}>
      <GoalsManager />
    </QueryClientProvider>,
  );
}

describe("exclusao de template com desfazer (etapa 71)", () => {
  beforeEach(() => {
    undo.exibido = null;
    excluir.mockClear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("o card some na hora, avisa com Desfazer e nao chama o banco", async () => {
    montar();
    const botao = await screen.findByLabelText("Excluir Vendas Q4");
    await act(async () => {
      botao.click();
    });
    // Sem esperar o prazo do desfazer: o banco nao e chamado.
    expect(excluir).not.toHaveBeenCalled();
    const emCache = ultimoQc!.getQueryData<{ id: string; title: string }[]>(["goal_templates"]) ?? [];
    expect(emCache.map((t) => t.id)).not.toContain("t1");
    expect(emCache.map((t) => t.id)).toContain("t2");
    expect(undo.exibido?.message).toContain("Vendas Q4");
    expect(undo.exibido?.message).toContain("removido");
    expect(excluir).not.toHaveBeenCalled();
  });

  it("Desfazer devolve o card sem tocar no banco", async () => {
    montar();
    const botao = await screen.findByLabelText("Excluir Vendas Q4");
    await act(async () => {
      botao.click();
    });

    await act(async () => {
      await undo.exibido!.onUndo();
    });
    await waitFor(() => expect(screen.getByText("Vendas Q4")).toBeTruthy());
    expect(excluir).not.toHaveBeenCalled();
  });

  it("a lixeira tem nome acessivel e fica separada dos outros botoes", async () => {
    montar();
    const lixeira = await screen.findByLabelText("Excluir Vendas Q4");
    expect(lixeira.parentElement?.className).toContain("border-l");
    expect(screen.getByLabelText("Duplicar Vendas Q4")).toBeTruthy();
    expect(screen.getByLabelText("Editar Vendas Q4")).toBeTruthy();
  });
});
