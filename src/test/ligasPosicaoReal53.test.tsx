import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, renderHook, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { LeagueCard } from "@/components/LeagueCard";
import { useLeagues } from "@/hooks/useLeagues";
import { leaguesService } from "@/services/leaguesService";

// Etapas 30 e 53: canais realtime na tabela certa e posicao sobre a liga
// inteira, nao sobre os 50 do placar.
const banco = vi.hoisted(() => ({
  assinaturas: [] as Array<{ table: string; filter?: string }>,
  filtrosOr: [] as string[],
  linhas: {} as Record<string, unknown>,
}));

vi.mock("@/hooks/useSoundEffects", () => ({
  useSoundEffects: () => ({ playAchievementSound: vi.fn(), playLevelUpSound: vi.fn() }),
}));
vi.mock("@/lib/authSessao", () => ({ usuarioDaSessao: async () => ({ id: "eu" }) }));
vi.mock("@/integrations/supabase/client", () => {
  const consulta = (tabela: string) => {
    let contagem = false;
    let unica = false;
    let aFrente = false;
    const b: Record<string, unknown> = {};
    for (const op of ["eq", "order", "limit"]) b[op] = () => b;
    b.select = (_c: string, opcoes?: { head?: boolean }) => {
      contagem = !!opcoes?.head;
      return b;
    };
    b.or = (filtro: string) => {
      banco.filtrosOr.push(filtro);
      aFrente = true;
      return b;
    };
    b.maybeSingle = () => {
      unica = true;
      return b;
    };
    b.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve(
        contagem
          ? { count: aFrente ? 69 : 80, error: null }
          : { data: unica ? banco.linhas[`${tabela}:minha`] : (banco.linhas[tabela] ?? []), error: null },
      ).then(ok);
    return b;
  };
  const canal = {
    on: (_e: string, cfg: { table: string; filter?: string }) => {
      banco.assinaturas.push(cfg);
      return canal;
    },
    subscribe: () => canal,
  };
  return { supabase: { from: consulta, channel: () => canal, removeChannel: vi.fn() } };
});

const liga = (tier: number, extra: Record<string, unknown> = {}) => ({
  id: `L${tier}`, name: `Liga ${tier}`, tier, icon: "*", color: "#000", min_xp_weekly: 0,
  promotion_slots: 10, demotion_slots: 5, xp_bonus_percent: 0, created_at: "", ...extra,
});
const membro = (user_id: string, weekly_xp: number) => ({
  id: user_id, user_id, league_id: "L2", weekly_xp,
  created_at: "2026-12-01T10:00:00.5+00:00", profile: { display_name: user_id },
});

const comProvedor = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
};

beforeEach(() => {
  banco.assinaturas.length = 0;
  banco.filtrosOr.length = 0;
  banco.linhas = {
    leagues: [liga(1), liga(2), liga(3, { min_xp_weekly: 500 })],
    "user_leagues:minha": membro("eu", 10),
    user_leagues: [membro("lider", 900), membro("fraco", 100), membro("parado", 0)],
  };
});

describe("etapa 30: realtime das ligas", () => {
  it("assina user_leagues da minha liga e o meu historico", async () => {
    renderHook(() => useLeagues(), { wrapper: comProvedor() });
    await waitFor(() =>
      expect(banco.assinaturas).toContainEqual(
        expect.objectContaining({ table: "user_leagues", filter: "league_id=eq.L2" }),
      ),
    );
    expect(banco.assinaturas).toContainEqual(
      expect.objectContaining({ table: "league_history", filter: "user_id=eq.eu" }),
    );
    expect(banco.assinaturas.map((a) => a.table)).not.toContain("league_members");
  });
});

describe("etapa 53: posicao real na liga", () => {
  it("conta quem esta a frente com o desempate do servidor", async () => {
    await expect(leaguesService.getColocacao(membro("eu", 10) as never)).resolves.toEqual({
      posicao: 70,
      total: 80,
    });
    expect(banco.filtrosOr[0]).toBe(
      'weekly_xp.gt.10,and(weekly_xp.eq.10,created_at.lt."2026-12-01T10:00:00.5+00:00"),' +
        'and(weekly_xp.eq.10,created_at.eq."2026-12-01T10:00:00.5+00:00",user_id.lt.eu)',
    );
  });

  it("mostra Nº de N fora do top e nao pinta promocao sem cumprir o minimo", async () => {
    const Envelope = comProvedor();
    render(<LeagueCard />, { wrapper: Envelope });

    expect(await screen.findByText("70º")).toBeInTheDocument();
    expect(screen.getByText("de 80")).toBeInTheDocument();

    const emblema = (posicao: string) => screen.getByText(posicao, { selector: "div" }).className;
    expect(emblema("1")).toContain("text-success"); // 900 XP >= 500
    expect(emblema("2")).not.toContain("text-success"); // abaixo do minimo da liga de cima
    expect(emblema("3")).not.toContain("text-success"); // sem XP
    // Liga de 80 com 5 vagas: rebaixa so' a partir do 76º, nao os ultimos do top 50.
    expect(emblema("3")).not.toContain("text-destructive");
  });
});
