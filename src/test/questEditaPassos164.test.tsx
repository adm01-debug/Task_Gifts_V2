import { renderHook, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { useUpdateQuest } from "@/hooks/useQuests";

/**
 * Etapa 164, caminho de edição: os passos antigos só podem sair depois que os
 * novos estiverem gravados. O banco falso abaixo guarda as linhas de verdade,
 * então o teste olha o que sobra na quest, não a ordem das chamadas.
 */

const banco = vi.hoisted(() => ({
  passos: [] as { id: string; quest_id: string; title: string; order_index: number }[],
  falharInsert: false,
  proximo: 0,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      let filtro: (p: (typeof banco.passos)[number]) => boolean = () => true;
      let apagar = false;
      let novos: typeof banco.passos | null = null;
      let atualizacao = false;
      const executar = () => {
        if (tabela === "custom_quests") return { data: { id: "quest-1", created_by: "gestor-1" }, error: null };
        if (novos) {
          if (banco.falharInsert) return { data: null, error: new Error("rede caiu") };
          const gravados = novos.map((p) => ({ ...p, id: `novo-${banco.proximo++}` }));
          banco.passos.push(...gravados);
          return { data: gravados, error: null };
        }
        if (apagar) {
          banco.passos = banco.passos.filter((p) => !filtro(p));
          return { data: null, error: null };
        }
        return { data: banco.passos.filter(filtro), error: null };
      };
      const consulta: Record<string, unknown> = {
        select: () => consulta,
        order: () => consulta,
        update: () => {
          atualizacao = true;
          return consulta;
        },
        insert: (linhas: typeof banco.passos) => {
          novos = linhas;
          return consulta;
        },
        delete: () => {
          apagar = true;
          return consulta;
        },
        eq: (coluna: "id" | "quest_id", valor: string) => {
          if (!atualizacao) filtro = (p) => p[coluna] === valor;
          return consulta;
        },
        in: (coluna: "id", valores: string[]) => {
          filtro = (p) => valores.includes(p[coluna]);
          return consulta;
        },
        maybeSingle: () => Promise.resolve(executar()),
        single: () => Promise.resolve(executar()),
        then: (resolver: (v: unknown) => unknown) => Promise.resolve(executar()).then(resolver),
      };
      return consulta;
    },
  },
}));

function envolver({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const salvar = (steps: { title: string }[]) => ({
  id: "quest-1",
  updates: { title: "Onboarding" },
  steps: steps.map((s) => ({ ...s, description: "", xp_reward: 10 })),
});

const titulos = () => banco.passos.map((p) => p.title);

beforeEach(() => {
  banco.falharInsert = false;
  banco.passos = [
    { id: "s1", quest_id: "quest-1", title: "Antigo 1", order_index: 0 },
    { id: "s2", quest_id: "quest-1", title: "Antigo 2", order_index: 1 },
    { id: "x1", quest_id: "outra", title: "De outra quest", order_index: 0 },
  ];
});

describe("editar quest com etapas (etapa 164)", () => {
  it("falha ao gravar os passos novos mantém os antigos", async () => {
    banco.falharInsert = true;
    const { result } = renderHook(() => useUpdateQuest(), { wrapper: envolver });

    await act(async () => {
      await expect(result.current.mutateAsync(salvar([{ title: "Novo" }]))).rejects.toThrow("rede caiu");
    });

    expect(titulos()).toEqual(["Antigo 1", "Antigo 2", "De outra quest"]);
  });

  it("sucesso troca os passos antigos pelos novos", async () => {
    const { result } = renderHook(() => useUpdateQuest(), { wrapper: envolver });

    await act(async () => {
      await result.current.mutateAsync(salvar([{ title: "Novo 1" }, { title: "Novo 2" }]));
    });

    expect(titulos()).toEqual(["De outra quest", "Novo 1", "Novo 2"]);
  });
});
