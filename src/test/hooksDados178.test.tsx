import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * Etapa 178 — os hooks de dados do dia a dia so eram usados por mock nos testes
 * de tela. Aqui o hook real roda: o que quebra de verdade e cache que nao
 * invalida depois da mutacao (moedas/XP que nao atualizam na tela) e progresso
 * de missao que nao casa com a missao certa.
 */

let usuarioAtual: { id: string } | null = { id: "u1" };

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: usuarioAtual }) }));

const getAll = vi.fn();
const getMissionsByDepartment = vi.fn();
const getUserProgress = vi.fn();
const updateProgress = vi.fn();

vi.mock("@/services/questsService", () => ({
  questsService: { getAll: (...a: unknown[]) => getAll(...a) },
}));
vi.mock("@/services/missionsService", () => ({
  missionsService: {
    getMissionsByDepartment: (...a: unknown[]) => getMissionsByDepartment(...a),
    getUserProgress: (...a: unknown[]) => getUserProgress(...a),
    updateProgress: (...a: unknown[]) => updateProgress(...a),
  },
}));

const getTemplates = vi.fn();
const getMyCheckins = vi.fn();
const getUpcomingCheckins = vi.fn();
const createCheckin = vi.fn();
const toast = vi.fn();

vi.mock("@/services/checkinsService", () => ({
  checkinsService: {
    getTemplates: (...a: unknown[]) => getTemplates(...a),
    getMyCheckins: (...a: unknown[]) => getMyCheckins(...a),
    getUpcomingCheckins: (...a: unknown[]) => getUpcomingCheckins(...a),
    createCheckin: (...a: unknown[]) => createCheckin(...a),
  },
}));

const getRecentKudos = vi.fn();
const giveKudos = vi.fn();
const deleteKudos = vi.fn();
vi.mock("@/services/kudosService", () => ({
  kudosService: {
    getRecentKudos: (...a: unknown[]) => getRecentKudos(...a),
    giveKudos: (...a: unknown[]) => giveKudos(...a),
    deleteKudos: (...a: unknown[]) => deleteKudos(...a),
    getKudosReceived: vi.fn(),
    getKudosGiven: vi.fn(),
    getKudosCount: vi.fn(),
    getBadges: vi.fn(),
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel: () => ({ on: () => ({ on: () => ({ subscribe: () => ({}) }) }) }),
    removeChannel: vi.fn(),
  },
}));
vi.mock("@/components/ui/sonner", () => ({
  toast: Object.assign((...a: unknown[]) => toast(...a), {
    success: vi.fn(),
    error: vi.fn(),
    promise: vi.fn(),
  }),
}));

function montar<T>(hook: () => T) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(hook, { wrapper }) };
}

beforeEach(() => {
  vi.clearAllMocks();
  usuarioAtual = { id: "u1" };
  getAll.mockResolvedValue([]);
  getMissionsByDepartment.mockResolvedValue([]);
  getUserProgress.mockResolvedValue([]);
  updateProgress.mockResolvedValue({ id: "p1" });
  getTemplates.mockResolvedValue([]);
  getMyCheckins.mockResolvedValue([]);
  getUpcomingCheckins.mockResolvedValue([]);
  createCheckin.mockResolvedValue({ id: "c1" });
  getRecentKudos.mockResolvedValue([]);
  giveKudos.mockResolvedValue({ xpCreditado: 10, kudos: { id: "k1" } });
});

describe("Hooks de dados do dia a dia (etapa 178)", () => {
  it("useQuests repassa o status para o servico", async () => {
    const { useQuests } = await import("@/hooks/useQuests");
    const { result } = montar(() => useQuests("active"));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getAll).toHaveBeenCalledWith("active");
  });

  it("useDepartmentMissions casa o progresso de cada missao com a missao certa", async () => {
    getMissionsByDepartment.mockResolvedValue([
      { id: "m1", title: "A" },
      { id: "m2", title: "B" },
    ]);
    getUserProgress.mockResolvedValue([
      { mission_id: "m2", progress_atual: 3 },
    ]);
    const { useDepartmentMissions } = await import("@/hooks/useMissions");
    const { result } = montar(() => useDepartmentMissions("d1"));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const progressoPorId = new Map(
      (result.current.data ?? []).map(
        (m: { id: string; progress?: { progress_atual: number } }) => [
          m.id,
          m.progress?.progress_atual ?? null,
        ],
      ),
    );
    expect(progressoPorId.get("m1")).toBeNull();
    expect(progressoPorId.get("m2")).toBe(3);
  });

  it("useUpdateMissionProgress invalida as missoes depois de atualizar", async () => {
    const { useUpdateMissionProgress, missionKeys } =
      await import("@/hooks/useMissions");
    const { client, result } = montar(() => useUpdateMissionProgress());
    const invalidar = vi.spyOn(client, "invalidateQueries");
    await act(async () => {
      await result.current.mutateAsync({ missionId: "m1", increment: 2 });
    });
    expect(updateProgress).toHaveBeenCalledWith("u1", "m1", 2);
    expect(invalidar).toHaveBeenCalledWith({ queryKey: missionKeys.all });
  });

  it("useCheckins invalida os check-ins e avisa ao agendar", async () => {
    const { useCheckins } = await import("@/hooks/useCheckins");
    const { client, result } = montar(() => useCheckins());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const invalidar = vi.spyOn(client, "invalidateQueries");
    await act(async () => {
      await result.current.createCheckin({
        employee_id: "u1",
        template_id: "t1",
        scheduled_at: "2026-01-01T10:00:00Z",
      });
    });
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ["checkins"] });
    expect(toast).toHaveBeenCalledWith({ title: "Check-in agendado!" });
  });

  it("useGiveKudos invalida o feed e avisa o XP creditado", async () => {
    const { useGiveKudos, kudosKeys } = await import("@/hooks/useKudos");
    const { client, result } = montar(() => useGiveKudos());
    const invalidar = vi.spyOn(client, "invalidateQueries");
    await act(async () => {
      await result.current.mutateAsync({
        to_user_id: "u2",
        badge_id: "b1",
        message: "valeu",
        toName: "Ana",
      });
    });
    expect(invalidar).toHaveBeenCalledWith({ queryKey: kudosKeys.all });
    const { toast: sonner } = await import("@/components/ui/sonner");
    expect(sonner.success).toHaveBeenCalledWith(
      "Kudos enviado para Ana.",
      expect.objectContaining({
        description: expect.stringContaining("+10 XP"),
      }),
    );
  });
});
