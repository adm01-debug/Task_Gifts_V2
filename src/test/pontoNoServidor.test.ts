import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O ponto passa a ser decidido pelo servidor (attendance_check_in). Enquanto a
 * migration não estiver aplicada, a RPC não existe e o serviço precisa seguir
 * pelo caminho antigo — senão ninguém consegue bater o ponto.
 */
const chamadas: Array<{ nome: string; args?: unknown }> = [];
const estado = vi.hoisted(() => ({
  rpc: null as null | ((nome: string) => Promise<{ data: unknown; error: unknown }>),
  registroDoDia: null as null | Record<string, unknown>,
}));

vi.mock("@/integrations/supabase/client", () => {
  const tabela = (nome: string) => {
    const api = {
      select: () => api,
      insert: (valores: unknown) => { chamadas.push({ nome: `${nome}.insert`, args: valores }); return api; },
      update: (valores: unknown) => { chamadas.push({ nome: `${nome}.update`, args: valores }); return api; },
      eq: () => api,
      is: () => api,
      gte: (coluna: string, valor: string) => { chamadas.push({ nome: `${nome}.gte`, args: { coluna, valor } }); return api; },
      lt: (coluna: string, valor: string) => { chamadas.push({ nome: `${nome}.lt`, args: { coluna, valor } }); return api; },
      order: () => api,
      limit: () => api,
      maybeSingle: async () => ({
        data:
          nome === "attendance_records"
            ? estado.registroDoDia
            : nome === "attendance_settings"
              ? { id: "cfg", department_id: null, work_start_time: "08:00", work_end_time: "18:00", tolerance_minutes: 10, xp_punctual_checkin: 15, xp_streak_bonus: 50, streak_milestone: 5 }
              : { id: "s1", user_id: "u1", current_streak: 0, best_streak: 0, last_punctual_date: null, total_punctual_days: 0 },
        error: null,
      }),
      single: async () => ({ data: { id: "r-local" }, error: null }),
    };
    return api;
  };
  return {
    supabase: {
      from: (nome: string) => tabela(nome),
      rpc: (nome: string) => {
        chamadas.push({ nome: `rpc:${nome}` });
        return estado.rpc!(nome);
      },
    },
  };
});
vi.mock("@/services/auditService", () => ({ auditService: { log: vi.fn().mockResolvedValue(undefined) } }));
vi.mock("@/services/notificationsService", () => ({ notificationsService: { create: vi.fn().mockResolvedValue(undefined) } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
const perfis = vi.hoisted(() => ({
  addXp: vi.fn().mockResolvedValue({ earned: 15, already: false }),
}));
vi.mock("@/services/profilesService", () => ({ profilesService: perfis }));
vi.mock("@/services/missionsService", () => ({ missionsService: { incrementByMetricKey: vi.fn().mockResolvedValue(undefined) } }));
vi.mock("@/services/achievementsService", () => ({ achievementsService: { checkStreakAchievements: vi.fn() } }));

const { attendanceService } = await import("@/services/attendanceService");

const semRpc = { code: "42883", message: "function public.attendance_check_in() does not exist" };

describe("ponto decidido no servidor", () => {
  beforeEach(() => {
    chamadas.length = 0;
    estado.registroDoDia = null;
  });

  it("usa a RPC e devolve a pontualidade que o servidor decidiu, não a do relógio", async () => {
    estado.rpc = async () => ({
      data: [{
        record_id: "r1",
        check_in: "2026-12-03T11:05:00+00:00",
        is_punctual: false,
        late_minutes: 95,
        current_streak: 0,
        streak_updated: false,
        streak_milestone_reached: false,
      }],
      error: null,
    });
    const r = await attendanceService.checkIn("u1");
    expect(r.isPunctual).toBe(false);
    expect(r.lateMinutes).toBe(95);
    expect(chamadas.some((c) => c.nome === "attendance_records.insert")).toBe(false);
  });

  it("a RPC grava o streak: o cliente não sobrescreve attendance_streaks", async () => {
    estado.rpc = async () => ({
      data: [{
        record_id: "r1",
        check_in: "2026-12-03T10:00:00+00:00",
        is_punctual: true,
        late_minutes: 0,
        current_streak: 3,
        streak_updated: true,
        streak_milestone_reached: false,
      }],
      error: null,
    });
    const r = await attendanceService.checkIn("u1");
    expect(r.isPunctual).toBe(true);
    expect(r.newStreak).toBe(3);
    expect(r.streakUpdated).toBe(true);
    expect(chamadas.some((c) => c.nome === "attendance_streaks.update")).toBe(false);
  });

  it("a RPC credita o XP na mesma transação: o cliente não credita de novo", async () => {
    estado.rpc = async () => ({
      data: [{
        record_id: "r1",
        check_in: "2026-12-03T10:00:00+00:00",
        is_punctual: true,
        late_minutes: 0,
        current_streak: 5,
        streak_updated: true,
        streak_milestone_reached: true,
        xp_credited: 65,
        xp_base: 15,
        bonus_xp: 50,
      }],
      error: null,
    });
    perfis.addXp.mockClear();
    const r = await attendanceService.checkIn("u1");
    expect(r.xpEarned).toBe(65);
    expect(r.bonusXp).toBe(50);
    expect(perfis.addXp).not.toHaveBeenCalled();
  });

  it("a RPC antiga (sem xp_credited) continua creditando pelo cliente", async () => {
    estado.rpc = async () => ({
      data: [{
        record_id: "r1",
        check_in: "2026-12-03T10:00:00+00:00",
        is_punctual: true,
        late_minutes: 0,
        current_streak: 1,
        streak_updated: true,
        streak_milestone_reached: false,
      }],
      error: null,
    });
    perfis.addXp.mockClear();
    const r = await attendanceService.checkIn("u1");
    expect(perfis.addXp).toHaveBeenCalledTimes(1);
    expect(r.xpEarned).toBe(15);
  });

  it("volta ao fluxo antigo quando a RPC ainda não existe no banco", async () => {
    estado.rpc = async () => ({ data: null, error: semRpc });
    const r = await attendanceService.checkIn("u1");
    expect(chamadas.some((c) => c.nome === "attendance_records.insert")).toBe(true);
    expect(r.record.id).toBe("r-local");
  });

  it("erro de negócio da RPC (ponto já batido) não cai no fluxo antigo", async () => {
    estado.rpc = async () => ({ data: null, error: { code: "23505", message: "Você já registrou o ponto de hoje." } });
    await expect(attendanceService.checkIn("u1")).rejects.toThrow("Você já registrou");
    expect(chamadas.some((c) => c.nome === "attendance_records.insert")).toBe(false);
  });

  it("depois das 21h o registro da manhã continua sendo o de hoje", async () => {
    vi.useFakeTimers();
    try {
      // 11:00Z = 08:00 em São Paulo (check-in da manhã)
      vi.setSystemTime(new Date("2026-12-03T11:00:00Z"));
      estado.rpc = async () => ({
        data: [{
          record_id: "r1",
          check_in: "2026-12-03T11:00:00+00:00",
          is_punctual: true,
          late_minutes: 0,
          current_streak: 1,
          streak_updated: true,
          streak_milestone_reached: false,
        }],
        error: null,
      });
      await attendanceService.checkIn("u1");
      const inicio = chamadas.find((c) => c.nome === "attendance_records.gte");
      const fim = chamadas.find((c) => c.nome === "attendance_records.lt");
      expect(inicio?.args).toEqual({ coluna: "check_in", valor: "2026-12-03T00:00:00-03:00" });
      expect(fim?.args).toEqual({ coluna: "check_in", valor: "2026-12-04T00:00:00-03:00" });

      // 00:30Z do dia seguinte = 21:30 do dia 2
      vi.setSystemTime(new Date("2026-12-04T00:30:00Z"));
      chamadas.length = 0;
      await attendanceService.getTodayRecord("u1");
      const inicioNoite = chamadas.find((c) => c.nome === "attendance_records.gte");
      expect(inicioNoite?.args).toEqual({ coluna: "check_in", valor: "2026-12-03T00:00:00-03:00" });
    } finally {
      vi.useRealTimers();
    }
  });
})
