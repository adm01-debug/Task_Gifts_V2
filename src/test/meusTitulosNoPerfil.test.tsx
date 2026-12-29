import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const estado = vi.hoisted(() => ({
  titulos: [] as any[],
  carregando: false,
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

vi.mock("@/hooks/useGamificationAppearance", () => ({
  useMyTitles: () => ({ data: estado.titulos, isLoading: estado.carregando }),
}));

import { MyTitlesCard } from "@/components/profile/MyTitlesCard";

function montar(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

/**
 * O card "Meus títulos" e o unico lugar onde a propria pessoa ve os titulos
 * que recebeu: `useMyTitles` existia desde a tela de admin sem nenhum consumidor.
 */
describe("Meus títulos no perfil", () => {
  beforeEach(() => {
    estado.titulos = [];
    estado.carregando = false;
  });

  it("explica o vazio em vez de sumir da tela", () => {
    montar(<MyTitlesCard />);
    expect(screen.getByText("Meus títulos")).toBeInTheDocument();
    expect(screen.getByText(/Ainda não há nenhum/)).toBeInTheDocument();
  });

  it("mostra prefixo, nome e sufixo do título vigente", () => {
    estado.titulos = [
      {
        id: "t1",
        user_id: "u1",
        title_id: "x",
        is_active: true,
        earned_at: "2026-01-10T12:00:00.000Z",
        expires_at: null,
        title: { name: "Guardião", prefix: "O", suffix: "do Time", icon: null, color: null },
      },
    ];
    montar(<MyTitlesCard />);
    expect(screen.getByText("O Guardião do Time")).toBeInTheDocument();
    expect(screen.getByText("1 em uso")).toBeInTheDocument();
  });

  it("separa título vencido e marca como vencido", async () => {
    estado.titulos = [
      {
        id: "t1",
        user_id: "u1",
        title_id: "x",
        is_active: true,
        earned_at: "2025-01-10T12:00:00.000Z",
        expires_at: "2025-02-10T12:00:00.000Z",
        title: { name: "Novato", prefix: null, suffix: null, icon: null, color: null },
      },
      {
        id: "t2",
        user_id: "u1",
        title_id: "y",
        is_active: true,
        earned_at: "2026-01-10T12:00:00.000Z",
        expires_at: null,
        title: { name: "Veterano", prefix: null, suffix: null, icon: null, color: null },
      },
    ];
    montar(<MyTitlesCard />);
    expect(screen.getByText("Novato")).toBeInTheDocument();
    expect(screen.getByText("Veterano")).toBeInTheDocument();
    expect(screen.getByText("Vencido")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("1 em uso · 1 vencido")).toBeInTheDocument());
  });

  it("ignora título desativado", () => {
    estado.titulos = [
      {
        id: "t1",
        user_id: "u1",
        title_id: "x",
        is_active: false,
        earned_at: "2026-01-10T12:00:00.000Z",
        expires_at: null,
        title: { name: "Retirado", prefix: null, suffix: null, icon: null, color: null },
      },
    ];
    montar(<MyTitlesCard />);
    expect(screen.queryByText("Retirado")).not.toBeInTheDocument();
    expect(screen.getByText(/Ainda não há nenhum/)).toBeInTheDocument();
  });
});