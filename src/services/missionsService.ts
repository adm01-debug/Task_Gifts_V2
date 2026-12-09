import { supabase } from "@/integrations/supabase/client";
import { diaLocal } from "@/lib/diaLocal";
import { profilesService } from "./profilesService";
import { logger } from "./loggingService";

export interface DepartmentMission {
  id: string;
  department_id: string | null;
  title: string;
  description: string | null;
  frequency: "daily" | "weekly" | "monthly";
  xp_reward: number;
  coin_reward: number;
  target_value: number;
  metric_key: string;
  icon: string;
  is_active: boolean;
  order_index: number;
  created_at: string;
}

export interface UserMissionProgress {
  id: string;
  user_id: string;
  mission_id: string;
  current_value: number;
  completed_at: string | null;
  period_start: string;
  period_end: string;
  claimed: boolean;
  created_at: string;
}

export interface MissionWithProgress extends DepartmentMission {
  progress?: UserMissionProgress;
}

export interface DepartmentRanking {
  id: string;
  department_id: string;
  user_id: string;
  period_type: string;
  period_start: string;
  period_end: string;
  metrics: Record<string, number>;
  total_score: number;
  rank_position: number | null;
  created_at: string;
}

/** Linha devolvida por get_department_rankings (XP do periodo, calculado na leitura). */
interface RankingLinhaRpc {
  user_id: string;
  department_id: string;
  period_start: string;
  period_end: string;
  total_score: number;
  rank_position: number | null;
  metrics: Record<string, number> | null;
}

// Helper to get period dates
function getPeriodDates(frequency: "daily" | "weekly" | "monthly"): { start: Date; end: Date } {
  // Os limites do periodo sao dias de calendario em America/Sao_Paulo, mas as
  // datas sao montadas em UTC puro: `new Date(ano, mes, dia)` ou `setDate()`
  // usam o fuso da maquina, e aberto do Japao (ou no runner UTC) o mes comecava
  // em 30/11. Meio-dia UTC fica longe de qualquer virada de dia.
  const [ano, mes, dia] = diaLocal().split("-").map(Number);
  /** Dia `d` do mes, normalizado (dia 0 = ultimo dia do mes anterior). */
  const emUTC = (d: number) => new Date(Date.UTC(ano, mes - 1, d, 12, 0, 0, 0));

  if (frequency === "daily") {
    return { start: emUTC(dia), end: emUTC(dia) };
  }

  if (frequency === "weekly") {
    const diaDaSemana = emUTC(dia).getUTCDay();
    const segunda = dia - ((diaDaSemana + 6) % 7);
    return { start: emUTC(segunda), end: emUTC(segunda + 6) };
  }

  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return { start: emUTC(1), end: emUTC(ultimoDia) };
}

export const missionsService = {
  // Get missions for a department (or general missions if departmentId is null)
  async getMissionsByDepartment(departmentId: string | null): Promise<DepartmentMission[]> {
    let query = supabase
      .from("department_missions")
      .select("*")
      .eq("is_active", true)
      .order("order_index");

    if (departmentId) {
      query = query.or(`department_id.eq.${departmentId},department_id.is.null`);
    } else {
      query = query.is("department_id", null);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as DepartmentMission[];
  },

  // Get all active missions
  async getAllMissions(): Promise<DepartmentMission[]> {
    const { data, error } = await supabase
      .from("department_missions")
      .select("*")
      .eq("is_active", true)
      .order("order_index");

    if (error) throw error;
    return (data || []) as DepartmentMission[];
  },

  // Get user's progress for missions
  async getUserProgress(userId: string, missionIds: string[]): Promise<UserMissionProgress[]> {
    if (missionIds.length === 0) return [];

    const today = diaLocal();

    // Uma missao pode ter a linha do periodo anterior ainda dentro da janela
    // (`.in` traz todas): a mais recente vence, senao a UI mostra o progresso
    // de ontem. Por isso a ordenacao explicita antes do Map do hook.
    const { data, error } = await supabase
      .from("user_mission_progress")
      .select("*")
      .eq("user_id", userId)
      .in("mission_id", missionIds)
      .gte("period_end", today)
      .order("period_start", { ascending: true });

    if (error) throw error;
    return (data || []) as UserMissionProgress[];
  },

  // Get or create progress for a mission
  async getOrCreateProgress(userId: string, mission: DepartmentMission): Promise<UserMissionProgress> {
    // period_end e o ULTIMO dia do periodo, nao o instante 23:59:59. Gravar
    // `toISOString()` dele convertia para UTC e adiantava um dia em qualquer
    // horario, o que fazia o progresso de ontem competir com o de hoje.
    const { start, end } = getPeriodDates(mission.frequency);
    const periodStart = diaLocal(start);
    const periodEnd = diaLocal(end);

    // Try to get existing progress
    const { data: existing } = await supabase
      .from("user_mission_progress")
      .select("*")
      .eq("user_id", userId)
      .eq("mission_id", mission.id)
      .eq("period_start", periodStart)
      .maybeSingle();

    if (existing) return existing as UserMissionProgress;

    // Create new progress
    const { data, error } = await supabase
      .from("user_mission_progress")
      .insert({
        user_id: userId,
        mission_id: mission.id,
        period_start: periodStart,
        period_end: periodEnd,
        current_value: 0,
      })
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Não foi possível registrar o progresso da missão.");
    return data as UserMissionProgress;
  },

  // Update mission progress
  async updateProgress(userId: string, missionId: string, increment: number = 1): Promise<UserMissionProgress> {
    // Get mission to check target
    const { data: mission } = await supabase
      .from("department_missions")
      .select("*")
      .eq("id", missionId)
      .maybeSingle();

    if (!mission) throw new Error("Missão não encontrada.");

    const progress = await this.getOrCreateProgress(userId, mission as DepartmentMission);

    const newValue = Math.min(progress.current_value + increment, (mission as DepartmentMission).target_value);
    const isCompleted = newValue >= (mission as DepartmentMission).target_value;

    const { data, error } = await supabase
      .from("user_mission_progress")
      .update({
        current_value: newValue,
        completed_at: isCompleted && !progress.completed_at ? new Date().toISOString() : progress.completed_at,
      })
      .eq("id", progress.id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Não foi possível atualizar o progresso da missão.");
    return data as UserMissionProgress;
  },

  // Claim mission reward
  async claimReward(userId: string, progressId: string): Promise<{ xp: number; coins: number }> {
    // Get progress with mission
    // Caminho novo: UPDATE condicional no banco (dono + concluída + ainda não
    // resgatada) numa operação só — dois cliques ou duas abas não passam os dois
    // (supabase/migrations/20261232010000).
     
    const { data: viaRpc, error: erroRpc } = await supabase.rpc("claim_mission_reward", {
      p_progress_id: progressId,
    });

    if (!erroRpc) {
      const linha = (Array.isArray(viaRpc) ? viaRpc[0] : viaRpc) as
        | { xp_reward?: number; coin_reward?: number }
        | undefined;
      const xp = linha?.xp_reward ?? 0;
      const coins = linha?.coin_reward ?? 0;
      if (xp > 0) {
        await profilesService.addXp(userId, xp, `mission_claim`, { kind: 'mission', sourceId: progressId });
      }
      if (coins > 0) {
        await profilesService.addCoins(userId, coins, { kind: 'mission', sourceId: progressId });
      }
      return { xp, coins };
    }

    // Função ainda não existe no banco (migration não aplicada): caminho antigo.
    if (!(erroRpc.code === "42883" || /claim_mission_reward.* does not exist/i.test(erroRpc.message ?? ""))) {
      throw new Error(
        /ja resgatada|nao concluida/i.test(erroRpc.message ?? "")
          ? "Esta recompensa já foi resgatada ou a missão não está concluída."
          : erroRpc.message || "Não foi possível resgatar a recompensa.",
      );
    }

    const { data: progress } = await supabase
      .from("user_mission_progress")
      .select("*, mission:department_missions(*)")
      .eq("id", progressId)
      .maybeSingle();

    if (!progress) throw new Error("Progresso da missão não encontrado.");

    const typedProgress = progress as { claimed?: boolean; completed_at?: string; mission?: DepartmentMission };
    if (typedProgress.claimed) throw new Error("Esta recompensa já foi resgatada.");
    if (!typedProgress.completed_at) throw new Error("A missão ainda não foi concluída.");

    const mission = typedProgress.mission as DepartmentMission;

    // Marca como resgatada de forma condicional: `claimed = false` no filtro
    // evita dois resgates concorrentes e o `.select()` prova que a linha foi
    // realmente atingida — sem isso o crédito abaixo seria dado mesmo com o
    // UPDATE barrado por RLS, e o toast anunciaria uma recompensa inexistente.
    const { data: linhaResgatada, error: erroResgate } = await supabase
      .from("user_mission_progress")
      .update({ claimed: true })
      .eq("id", progressId)
      .eq("claimed", false)
      .select("id")
      .maybeSingle();

    if (erroResgate) {
      throw new Error(erroResgate.message || "Não foi possível registrar o resgate da recompensa.");
    }
    if (!linhaResgatada) throw new Error("Esta recompensa já foi resgatada.");

    // Add rewards
    if (mission.xp_reward > 0) {
      await profilesService.addXp(userId, mission.xp_reward, `mission_${mission.metric_key}`, { kind: 'mission', sourceId: progressId });
    }
    if (mission.coin_reward > 0) {
      await profilesService.addCoins(userId, mission.coin_reward, { kind: 'mission', sourceId: progressId });
    }

    return { xp: mission.xp_reward, coins: mission.coin_reward };
  },

  // Ranking departamental do periodo corrente. Sai da RPC que agrega o extrato
  // real de XP (economy_grants) por equipe — a tabela department_rankings nunca
  // teve escritor, entao ler dela sempre devolvia vazio.
  async getDepartmentRankings(departmentId: string, periodType: "weekly" | "monthly" = "weekly"): Promise<DepartmentRanking[]> {
    return this.getRankingsPorPeriodo(departmentId, periodType);
  },

  // Get all rankings for current period
  async getAllRankings(periodType: "weekly" | "monthly" = "weekly"): Promise<DepartmentRanking[]> {
    return this.getRankingsPorPeriodo(undefined, periodType);
  },

  async getRankingsPorPeriodo(departmentId: string | undefined, periodType: "weekly" | "monthly"): Promise<DepartmentRanking[]> {
    const { data, error } = await supabase.rpc("get_department_rankings", {
      p_department_id: departmentId ?? null,
      p_period_type: periodType,
    });

    if (error) throw error;

    return ((data ?? []) as RankingLinhaRpc[]).map((linha) => ({
      id: `${linha.department_id}:${linha.user_id}:${linha.period_start}`,
      department_id: linha.department_id,
      user_id: linha.user_id,
      period_type: periodType,
      period_start: linha.period_start,
      period_end: linha.period_end,
      metrics: linha.metrics ?? {},
      total_score: linha.total_score ?? 0,
      rank_position: linha.rank_position,
      created_at: linha.period_start,
    }));
  },

  // Increment progress for all missions matching a metric key
  async incrementByMetricKey(userId: string, metricKey: string, increment: number = 1): Promise<void> {
    try {
      // Get all active missions that match this metric key
      const { data: missions, error } = await supabase
        .from("department_missions")
        .select("*")
        .eq("is_active", true)
        .eq("metric_key", metricKey);

      if (error) throw error;
      if (!missions || missions.length === 0) return;

      // Update progress for each matching mission
      for (const mission of missions) {
        await this.getOrCreateProgress(userId, mission as DepartmentMission);
        await this.updateProgress(userId, mission.id, increment);
      }
    } catch (e) {
      logger.apiError(`Failed to update mission progress for metric ${metricKey}`, e, "missionsService");
    }
  },
};
