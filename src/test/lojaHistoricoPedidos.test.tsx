import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PurchaseHistory } from "@/components/shop/PurchaseHistory";

/** Histórico de resgates contra um banco falso: só volta a coluna que o SELECT pedir. */
const banco = vi.hoisted(() => ({ linhas: [] as Record<string, unknown>[] }));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = () => {
    let colunas: string[] = [];
    let faixa = [0, Infinity];
    const q = {
      select(texto: string) {
        colunas = texto.replace(/\w+:\w+\([^)]*\)/g, "").split(",").map((c) => c.trim()).filter(Boolean);
        return q;
      },
      eq: () => q,
      order: () => q,
      limit(n: number) {
        faixa = [0, n - 1];
        return q;
      },
      range(de: number, ate: number) {
        faixa = [de, ate];
        return q;
      },
      then(ok: (r: unknown) => unknown, erro?: (e: unknown) => unknown) {
        const data = banco.linhas.slice(faixa[0], faixa[1] + 1).map((linha) => ({
          ...Object.fromEntries(colunas.map((c) => [c, linha[c]])),
          reward: linha.reward,
        }));
        return Promise.resolve({ data, error: null }).then(ok, erro);
      },
    };
    return q;
  };
  return { supabase: { from: consulta } };
});
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

const pedido = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `p${n}`,
  user_id: "u1",
  reward_id: "r1",
  status: "delivered",
  quantity: 1,
  total_coins: 100,
  created_at: "2026-12-01T12:00:00Z",
  requires_dual_approval: false,
  first_approver_id: null,
  reward: { id: "r1", name: `Caneca ${n}`, category: "product" },
  ...extra,
});

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <PurchaseHistory />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  banco.linhas = [];
});

describe("histórico de resgates", () => {
  // Etapa 45: o enum segue "pending" depois da 1ª aprovação.
  it("pedido com a 1ª de duas aprovações aparece como aguardando a 2ª", async () => {
    banco.linhas = [
      pedido(1, { status: "pending", requires_dual_approval: true, first_approver_id: "gestor" }),
      pedido(2, { status: "pending", requires_dual_approval: true }),
    ];
    montar();
    expect(await screen.findByText("Aguardando 2ª aprovação")).toBeInTheDocument();
    expect(screen.getAllByText("PENDENTE")).toHaveLength(1);
  });
});
