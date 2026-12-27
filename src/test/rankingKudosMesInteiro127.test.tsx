import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { KudosRanking } from "@/components/KudosRanking";

// Etapa 127: o ranking do mes contava so' os 100 kudos mais recentes.
const banco = vi.hoisted(() => ({ faixas: [] as number[][] }));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [{ id: "u1", display_name: "Ana" }] }),
}));
vi.mock("@/integrations/supabase/client", () => {
  // 1200 kudos no mes: passa da pagina de 1000 do PostgREST.
  const todos = Array.from({ length: 1200 }, () => ({ to_user_id: "u1", badge_id: null }));
  const consulta = (tabela: string) => {
    let faixa: number[] = [0, 99];
    const b: Record<string, unknown> = {};
    for (const op of ["select", "eq", "gte", "order", "limit", "in"]) b[op] = () => b;
    b.range = (de: number, ate: number) => {
      banco.faixas.push([de, ate]);
      faixa = [de, ate];
      return b;
    };
    b.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve({
        data: tabela === "kudos" ? todos.slice(faixa[0], faixa[1] + 1) : [],
        error: null,
      }).then(ok);
    return b;
  };
  return { supabase: { from: consulta } };
});

describe("etapa 127: ranking mensal de kudos", () => {
  it("conta o mes inteiro, pagina a pagina", async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <KudosRanking />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("1200 kudos")).toBeInTheDocument();
    expect(banco.faixas).toEqual([[0, 999], [1000, 1999]]);
  });
});
