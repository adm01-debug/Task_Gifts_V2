import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PurchaseHistory } from "@/components/shop/PurchaseHistory";
import { PurchasesManager } from "@/components/shop-admin/PurchasesManager";

/**
 * Listas de pedidos contra um banco falso que filtra (eq), recorta (range) e
 * conta como o PostgREST: só volta a coluna que o SELECT pedir.
 */
const banco = vi.hoisted(() => ({ linhas: [] as Record<string, unknown>[], falhar: false }));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = () => {
    let colunas: string[] = [];
    let faixa = [0, Infinity];
    let soContar = false;
    const filtros: [string, unknown][] = [];
    const q = {
      select(texto: string, opcoes?: { head?: boolean }) {
        colunas = texto.replace(/\w+:\w+\([^)]*\)/g, "").split(",").map((c) => c.trim()).filter(Boolean);
        soContar = !!opcoes?.head;
        return q;
      },
      eq(coluna: string, valor: unknown) {
        filtros.push([coluna, valor]);
        return q;
      },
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
        const filtradas = banco.linhas.filter((linha) => filtros.every(([c, v]) => linha[c] === v));
        const data = filtradas.slice(faixa[0], faixa[1] + 1).map((linha) => ({
          ...Object.fromEntries(colunas.map((c) => [c, linha[c]])),
          reward: linha.reward,
        }));
        const resposta = soContar
          ? { data: null, count: filtradas.length, error: null }
          : banco.falhar
            ? { data: null, error: new Error("sem rede") }
            : { data, error: null };
        return Promise.resolve(resposta).then(ok, erro);
      },
    };
    return q;
  };
  return { supabase: { from: consulta, rpc: async () => ({ data: [], error: null }) } };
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

const montar = (Tela: React.ComponentType = PurchaseHistory) => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter>
        <Tela />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return cliente;
};

const pedidos = (quantos: number) => Array.from({ length: quantos }, (_, i) => pedido(i + 1));

beforeEach(() => {
  banco.linhas = [];
  banco.falhar = false;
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

  // Etapa 132: o histórico parava nos 50 mais recentes.
  it("carrega os resgates antigos, além dos 50 primeiros", async () => {
    banco.linhas = pedidos(60);
    montar();
    expect(await screen.findByText("Caneca 50")).toBeInTheDocument();
    expect(screen.queryByText("Caneca 55")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));

    expect(await screen.findByText("Caneca 55")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Carregar mais" })).not.toBeInTheDocument();
  });

  it("falha ao carregar mais mantém a lista e avisa", async () => {
    banco.linhas = pedidos(60);
    montar();
    await screen.findByText("Caneca 1");
    banco.falhar = true;

    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar mais resgates.");
    expect(screen.getByText("Caneca 1")).toBeInTheDocument();
  });

  // Um resgate novo desloca o range: a última linha da 1ª página volta na 2ª.
  it("pedido novo entre duas páginas não duplica a linha da borda", async () => {
    banco.linhas = pedidos(60);
    montar();
    await screen.findByText("Caneca 50");
    banco.linhas = [pedido(61), ...banco.linhas];

    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));

    expect(await screen.findByText("Caneca 55")).toBeInTheDocument();
    expect(screen.getAllByText("Caneca 50")).toHaveLength(1);
  });

  it("busca sem resultado avisa que há resgates antigos não carregados", async () => {
    banco.linhas = pedidos(60);
    montar();
    await screen.findByText("Caneca 1");

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Caneca 55" } });

    expect(await screen.findByText(/A busca cobre só os resgates já carregados/)).toBeInTheDocument();
  });
});

describe("pedidos no painel da loja (etapa 132)", () => {
  const com120EUmPendenteAntigo = () => {
    banco.linhas = pedidos(120);
    banco.linhas[110] = pedido(111, { status: "pending" });
  };

  it("conta total e pendentes no banco, não nos 50 carregados", async () => {
    com120EUmPendenteAntigo();
    montar(PurchasesManager);
    expect(await screen.findByRole("heading", { name: "Pedidos (120)" })).toBeInTheDocument();
    expect(screen.getByText("1 pendente(s)")).toBeInTheDocument();
    expect(screen.queryByText("Caneca 111")).not.toBeInTheDocument();
  });

  it("o filtro Pendentes busca no servidor o pedido antigo", async () => {
    com120EUmPendenteAntigo();
    montar(PurchasesManager);
    await screen.findByText("Caneca 1");

    fireEvent.click(screen.getByRole("button", { name: "Pendentes" }));

    expect(await screen.findByText("Caneca 111")).toBeInTheDocument();
    expect(screen.queryByText("Caneca 1")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pendentes" })).toHaveAttribute("aria-pressed", "true");
  });

  it("pedido que sai do filtro fecha a revisão, que não reabre sozinha", async () => {
    banco.linhas = [pedido(1, { status: "pending" })];
    const cliente = montar(PurchasesManager);
    fireEvent.click(await screen.findByRole("button", { name: "Pendentes" }));
    fireEvent.click(await screen.findByRole("button", { name: "Revisar" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    banco.linhas = [pedido(1, { status: "approved" })];
    await cliente.invalidateQueries();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    banco.linhas = [pedido(1, { status: "pending" })];
    await cliente.invalidateQueries();
    expect(await screen.findByText("Caneca 1")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("carregar mais traz a página seguinte", async () => {
    banco.linhas = pedidos(60);
    montar(PurchasesManager);
    await screen.findByText("Caneca 1");
    expect(screen.queryByText("Caneca 55")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));

    expect(await screen.findByText("Caneca 55")).toBeInTheDocument();
  });

  it("status sem pedido diz isso, e falha de leitura não vira lista vazia", async () => {
    banco.linhas = pedidos(2);
    montar(PurchasesManager);
    await screen.findByText("Caneca 1");

    fireEvent.click(screen.getByRole("button", { name: "Cancelados" }));
    expect(await screen.findByText("Nenhum pedido com esse status")).toBeInTheDocument();

    banco.falhar = true;
    fireEvent.click(screen.getByRole("button", { name: "Aprovados" }));
    expect(await screen.findByText("Falha ao carregar os pedidos")).toBeInTheDocument();
  });
});
