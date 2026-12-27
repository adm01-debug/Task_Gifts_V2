import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLeagues } from "@/hooks/useLeagues";

// Etapa 30: a pagina /leagues usa `useLeagues` e tambem monta o `LeagueCard`,
// que usa o mesmo hook. Com o mesmo nome de canal, o realtime-js devolve o canal
// ja inscrito e o segundo `.on("postgres_changes")` lanca, derrubando a tela.
// Aqui o canal e' o cliente realtime de verdade, so' sem rede.
vi.mock("@/lib/authSessao", () => ({ usuarioDaSessao: async () => ({ id: "eu" }) }));
vi.mock("@/integrations/supabase/client", async () => {
  const { RealtimeClient } = await import("@supabase/realtime-js");
  class SemRede {
    readyState = 0;
    send() {}
    close() {}
  }
  const realtime = new RealtimeClient("ws://localhost/socket", {
    params: { apikey: "x" },
    transport: SemRede as never,
  });
  const linha = { user_id: "eu", league_id: "L2", weekly_xp: 0, created_at: "2026-12-01" };
  const from = () => {
    let unica = false;
    const b: Record<string, unknown> = {};
    for (const op of ["select", "eq", "or", "order", "limit"]) b[op] = () => b;
    b.maybeSingle = () => {
      unica = true;
      return b;
    };
    b.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve({ data: unica ? linha : [], count: 0, error: null }).then(ok);
    return b;
  };
  return {
    supabase: {
      from,
      channel: (nome: string) => realtime.channel(nome),
      removeChannel: (canal: never) => realtime.removeChannel(canal),
    },
  };
});

function Cartao() {
  useLeagues();
  return <p>cartão montado</p>;
}

function Pagina() {
  const { myLeague } = useLeagues();
  return myLeague ? <Cartao /> : <p>carregando</p>;
}

describe("etapa 30: duas montagens de useLeagues", () => {
  it("assina o realtime nas duas sem derrubar a tela", async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Pagina />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("cartão montado")).toBeInTheDocument();
  });
});
