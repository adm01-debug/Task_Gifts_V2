import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const toast = vi.hoisted(() => ({ info: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

vi.mock("@/components/navigation/PageShell", () => ({
  PageShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/hooks/useSEO", () => ({ useSEO: () => ({}) }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" }, loading: false }) }));
vi.mock("@/hooks/useProfiles", () => ({ useCurrentProfile: () => ({ data: null }) }));
vi.mock("@/components/FloatingActionButton", () => ({ FloatingActionButton: () => null }));
vi.mock("@/components/BehavioralBadgesWidget", () => ({ BehavioralBadgesWidget: () => null }));
vi.mock("@/components/ActivityComments", () => ({ ActivityComments: () => null }));
vi.mock("@/components/ActivityReactions", () => ({ ActivityReactions: () => null }));
vi.mock("@/hooks/useActivityComments", () => ({ useCommentsCounts: () => ({ data: {} }) }));
vi.mock("@/hooks/useActivityReactions", () => ({ useActivityReactions: () => ({ reactions: {} }) }));

const dados = vi.hoisted(() => ({
  atribuicoes: undefined as unknown,
  duelos: undefined as unknown,
  atividades: [] as unknown[],
}));

vi.mock("@/hooks/useQuests", () => ({
  useMyAssignments: () => ({ data: dados.atribuicoes, isLoading: !dados.atribuicoes, isFetching: !dados.atribuicoes, isError: false, refetch: vi.fn() }),
  useQuest: (id: string) => ({ data: { id, title: `Missão ${id}`, xp_reward: 10 } }),
  useQuestSteps: () => ({ data: [] }),
  useUpdateQuestProgress: () => ({ mutate: vi.fn(), isPending: false }),
  useCompleteQuest: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/useDuels", () => ({
  useUserDuels: () => ({ data: dados.duelos, isLoading: false, isFetching: false, isError: false, refetch: vi.fn() }),
  useAcceptDuel: () => ({ mutate: vi.fn() }),
  useDeclineDuel: () => ({ mutate: vi.fn() }),
  useCancelDuel: () => ({ mutate: vi.fn() }),
  useCompleteDuel: () => ({ mutate: vi.fn() }),
  useSettleDueDuels: () => undefined,
}));
vi.mock("@/hooks/useAchievements", () => ({
  useAllAchievements: () => ({
    data: [{ id: "uuid-1", key: "first_kudos", name: "Primeiro kudos", description: "", icon: "x", category: "general", rarity: "common", xp_reward: 1, coin_reward: 1 }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useUserAchievements: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@/hooks/useSocialFeed", () => ({
  useSocialFeed: () => ({ activities: dados.atividades, isLoading: false, isError: false, refetch: vi.fn() }),
}));

const logs = vi.hoisted(() => ({ linhas: [] as unknown[], colunas: [] as string[] }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const consulta: Record<string, unknown> = {
        select: (colunas: string) => {
          if (tabela === "audit_logs") logs.colunas.push(colunas);
          return consulta;
        },
        in: () => consulta,
        eq: () => consulta,
        order: () => consulta,
        limit: () => consulta,
        then: (resolver: (v: unknown) => unknown) =>
          Promise.resolve({ data: tabela === "audit_logs" ? logs.linhas : [], error: null }).then(resolver),
      };
      return consulta;
    },
  },
}));

import MinhasMissoes from "@/pages/MinhasMissoes";
import Duels from "@/pages/Duels";
import Achievements from "@/pages/Achievements";
import SocialFeed from "@/pages/SocialFeed";
import { resolveNotificationUrl } from "@/lib/notificationUrl";

const rolagem = vi.fn();
function EspiaoDaUrl() {
  return <output data-testid="url">{useLocation().search}</output>;
}
const busca = () => screen.getByTestId("url").textContent;

function arvore(url: string, pagina: ReactNode, cliente: QueryClient) {
  return (
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={[url]}>
        {pagina}
        <EspiaoDaUrl />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const montar = (url: string, pagina: ReactNode) => render(arvore(url, pagina, new QueryClient()));
const esperar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = rolagem;
  dados.atribuicoes = undefined;
  dados.duelos = undefined;
  dados.atividades = [];
});
afterEach(() => vi.useRealTimers());

const atribuicao = { id: "a1", quest_id: "q1", current_step: 0, completed_at: null };

describe("etapa 174: a página destino rola até o item do aviso", () => {
  it("missão: rola, realça e tira o parâmetro da URL depois", async () => {
    dados.atribuicoes = [atribuicao];
    montar("/minhas-missoes?highlight=quest:q1", <MinhasMissoes />);
    await esperar(100);
    expect(document.querySelector('[data-destaque="quest:q1"]')).toHaveTextContent("Missão q1");
    expect(rolagem).toHaveBeenCalledTimes(1);
    expect(busca()).toBe("?highlight=quest:q1");

    await esperar(3_100);
    expect(busca()).toBe("");
    expect(document.querySelector("[data-destaque]")).toBeNull();
    expect(toast.info).not.toHaveBeenCalled();
  });

  it("só avisa que o item sumiu depois que os dados chegam", async () => {
    const cliente = new QueryClient();
    const tela = render(arvore("/minhas-missoes?highlight=quest:apagada", <MinhasMissoes />, cliente));
    await esperar(100);
    expect(toast.info).not.toHaveBeenCalled();
    expect(busca()).toBe("?highlight=quest:apagada");

    dados.atribuicoes = [atribuicao];
    tela.rerender(arvore("/minhas-missoes?highlight=quest:apagada", <MinhasMissoes />, cliente));
    await esperar(100);
    expect(toast.info).toHaveBeenCalledTimes(1);
    expect(toast.info).toHaveBeenCalledWith("Este item não está mais disponível");
    expect(busca()).toBe("");
  });

  it("conquista apontada pela chave do servidor", async () => {
    montar("/conquistas?highlight=achievement:first_kudos", <Achievements />);
    await esperar(100);
    expect(document.querySelector('[data-destaque="achievement:first_kudos"]')).toHaveTextContent("Primeiro kudos");
    expect(rolagem).toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
  });

  it("duelo mais antigo que os seis do histórico ainda aparece", async () => {
    dados.duelos = Array.from({ length: 8 }, (_, i) => ({
      id: `d${i}`,
      status: "completed",
      challenger_id: "u1",
      opponent_id: "u2",
      winner_id: null,
      challenger: { display_name: "Eu" },
      opponent: { display_name: `Colega ${i}` },
      xp_reward: 0,
      coin_reward: 0,
      created_at: "2026-12-01T00:00:00Z",
      ends_at: "2026-12-02T00:00:00Z",
    }));
    montar("/duelos?highlight=duel:d7", <Duels />);
    await esperar(100);
    expect(screen.getByText("Colega 7")).toBeInTheDocument();
    expect(rolagem).toHaveBeenCalled();
    await esperar(3_100);
    expect(busca()).toBe("");
    expect(screen.getByText("Colega 7")).toBeInTheDocument();
    expect(toast.info).not.toHaveBeenCalled();
  });

  it("feed: realça o recebimento pelo id do kudos", async () => {
    const base = { userName: "Ana", avatarUrl: null, metadata: {}, icon: "x", color: "", createdAt: new Date().toISOString() };
    dados.atividades = [
      { ...base, id: "log-1", type: "kudos_given", entityId: "k1", userId: "u2", message: "enviou" },
      { ...base, id: "log-2", type: "kudos_received", entityId: "k1", userId: "u2", message: "recebeu" },
    ];
    montar("/feed?highlight=kudos:k1", <SocialFeed />);
    await esperar(100);
    const alvos = document.querySelectorAll('[data-destaque="kudos:k1"]');
    expect(alvos).toHaveLength(1);
    expect(alvos[0]).toHaveTextContent("recebeu");
    expect(rolagem).toHaveBeenCalled();
  });

  it("o serviço do feed entrega o id do registro de origem", async () => {
    vi.useRealTimers();
    const { socialFeedService } = await import("@/services/socialFeedService");
    logs.linhas = [{ id: "log-2", user_id: "u2", action: "kudos_received", entity_id: "k1", metadata: null, created_at: "2026-12-01T00:00:00Z" }];
    const [atividade] = await socialFeedService.getRecentActivities();
    expect(atividade.entityId).toBe("k1");
    expect(logs.colunas[0]).toContain("entity_id");
  });

  it.each([
    ["quest", { questId: "q1" }, "/minhas-missoes?highlight=quest:q1"],
    ["achievement_unlocked", { achievementKey: "first_kudos" }, "/conquistas?highlight=achievement:first_kudos"],
    ["badge_unlocked", { achievementKey: "trail_master" }, "/conquistas?highlight=achievement:trail_master"],
  ])("aviso de %s leva ao item", (tipo, data, destino) => {
    expect(resolveNotificationUrl(tipo, data)).toBe(destino);
  });
});
