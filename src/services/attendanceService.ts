import { supabase } from "@/integrations/supabase/client";
import { auditService } from "./auditService";
import { profilesService } from "./profilesService";
import { notificationsService } from "./notificationsService";
import { missionsService } from "./missionsService";
import { logger } from "./loggingService";
import { achievementsService } from "./achievementsService";
import { diaAnterior, diaLocal, diaSeguinte, inicioDoDia } from "@/lib/diaLocal";
import { registrarDanoNoChefao } from "./bossBattleService";

export interface AttendanceRecord {
  id: string;
  user_id: string;
  check_in: string;
  check_out: string | null;
  is_punctual: boolean;
  late_minutes: number;
  notes: string | null;
  created_at: string;
}

export interface AttendanceSettings {
  id: string;
  department_id: string | null;
  work_start_time: string;
  work_end_time: string;
  tolerance_minutes: number;
  xp_punctual_checkin: number;
  xp_streak_bonus: number;
  streak_milestone: number;
}

export interface AttendanceStreak {
  id: string;
  user_id: string;
  current_streak: number;
  best_streak: number;
  last_punctual_date: string | null;
  total_punctual_days: number;
  updated_at: string;
}

export interface CheckInResult {
  record: AttendanceRecord;
  isPunctual: boolean;
  lateMinutes: number;
  xpEarned: number;
  bonusXp: number;
  streakUpdated: boolean;
  newStreak: number;
  streakMilestoneReached: boolean;
  comboMultiplier: number;
}

/** O Postgres devolve 42883 quando a função não existe (migration não aplicada). */
function funcaoAusente(erro: { code?: string; message?: string }): boolean {
  return erro?.code === "42883" || /function .*attendance_check_(in|out).* does not exist/i.test(erro?.message ?? "");
}

export const attendanceService = {
  async getSettings(departmentId?: string): Promise<AttendanceSettings> {
    let query = supabase
      .from('attendance_settings')
      .select('*');
    
    if (departmentId) {
      query = query.eq('department_id', departmentId);
    } else {
      query = query.is('department_id', null);
    }

    const { data, error } = await query.maybeSingle();
    
    if (error) throw error;
    
    // Return default settings if none found
    if (!data) {
      return {
        id: '',
        department_id: null,
        work_start_time: '08:00:00',
        work_end_time: '18:00:00',
        tolerance_minutes: 10,
        xp_punctual_checkin: 15,
        xp_streak_bonus: 50,
        streak_milestone: 5
      };
    }
    
    return data as AttendanceSettings;
  },

  async getUserStreak(userId: string): Promise<AttendanceStreak | null> {
    const { data, error } = await supabase
      .from('attendance_streaks')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    return data as AttendanceStreak | null;
  },

  async getOrCreateStreak(userId: string): Promise<AttendanceStreak> {
    const existing = await this.getUserStreak(userId);
    if (existing) return existing;

    const { data, error } = await supabase
      .from('attendance_streaks')
      .insert({ user_id: userId })
      .select()
      .single();

    // A migration 20261232050000 tirou o INSERT direto de attendance_streaks:
    // quem cria a linha é o attendance_check_in(). Quando ela já existe (ou a
    // escrita não é permitida), reler é o caminho certo — não estourar a tela.
    if (error) {
      const releitura = await this.getUserStreak(userId);
      if (releitura) return releitura;
      throw error;
    }
    return data as AttendanceStreak;
  },

  async getTodayRecord(userId: string): Promise<AttendanceRecord | null> {
    const hoje = diaLocal();

    const { data, error } = await supabase
      .from('attendance_records')
      .select('*')
      .eq('user_id', userId)
      .gte('check_in', inicioDoDia(hoje))
      .lt('check_in', inicioDoDia(diaSeguinte()))
      .order('check_in', { ascending: false })
      // Sem o limit, duas batidas no mesmo dia faziam o maybeSingle devolver
      // PGRST116 e a tela de ponto quebrava inteira.
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return data as AttendanceRecord | null;
  },

  async getRecentRecords(userId: string, days: number = 7): Promise<AttendanceRecord[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const { data, error } = await supabase
      .from('attendance_records')
      .select('*')
      .eq('user_id', userId)
      .gte('check_in', startDate.toISOString())
      .order('check_in', { ascending: false });

    if (error) throw error;
    return (data || []) as AttendanceRecord[];
  },

  async checkIn(userId: string): Promise<CheckInResult> {
    const settings = await this.getSettings();
    const now = new Date();

    // A única trava contra bater o ponto duas vezes era a UI: um segundo clique
    // inseria outra linha e podia reiniciar o streak.
    const jaBatido = await this.getTodayRecord(userId);
    if (jaBatido) {
      throw new Error('Você já registrou o ponto de hoje.');
    }

    // Caminho novo: quem decide hora, fuso, pontualidade e streak é o servidor
    // (20261232040000). O relógio do celular deixa de valer para pontualidade.
    const { data: rpc, error: erroRpc } = await supabase.rpc('attendance_check_in');
    if (erroRpc && !funcaoAusente(erroRpc)) {
      throw new Error(erroRpc.message || 'Não foi possível registrar o ponto.');
    }

    let record: AttendanceRecord | null = null;
    let isPunctual = false;
    let lateMinutes = 0;
    let streakUpdated = false;
    let newStreak = 0;
    let streakMilestoneReached = false;
    // 20261267000000: a RPC credita o XP na mesma transação e devolve o que
    // creditou; quando ela ainda é a versão antiga, o crédito sai por fora.
    let creditadoNoServidor: { xp: number; base: number; bonus: number } | null = null;

    if (!erroRpc && rpc) {
      const linha = (Array.isArray(rpc) ? rpc[0] : rpc) as {
        record_id: string;
        check_in: string;
        is_punctual: boolean;
        late_minutes: number;
        current_streak: number;
        streak_updated: boolean;
        streak_milestone_reached: boolean;
        xp_credited?: number;
        xp_base?: number;
        bonus_xp?: number;
      };
      if (typeof linha.xp_credited === 'number') {
        creditadoNoServidor = {
          xp: linha.xp_credited,
          base: linha.xp_base ?? 0,
          bonus: linha.bonus_xp ?? 0,
        };
      }
      isPunctual = linha.is_punctual;
      lateMinutes = linha.late_minutes;
      streakUpdated = linha.streak_updated;
      newStreak = linha.current_streak;
      streakMilestoneReached = linha.streak_milestone_reached;
      // A RPC não devolve a linha inteira; relê para a tela ter o registro.
      record = await this.getTodayRecord(userId);
      if (!record) {
        record = {
          id: linha.record_id,
          user_id: userId,
          check_in: linha.check_in,
          check_out: null,
          is_punctual: linha.is_punctual,
          late_minutes: linha.late_minutes,
          notes: null,
          created_at: linha.check_in,
        };
      }
    } else {
      // Fallback do rollout: enquanto a migration não está aplicada, o fluxo
      // antigo continua funcionando (policies de escrita ainda existem).
      const [startHour, startMinute] = settings.work_start_time.split(':').map(Number);
      const workStart = new Date(now);
      workStart.setHours(startHour, startMinute, 0, 0);
      const toleranceEnd = new Date(workStart);
      toleranceEnd.setMinutes(toleranceEnd.getMinutes() + settings.tolerance_minutes);

      isPunctual = now <= toleranceEnd;
      lateMinutes = isPunctual ? 0 : Math.floor((now.getTime() - toleranceEnd.getTime()) / 60000);

      const { data, error } = await supabase
        .from('attendance_records')
        .insert({
          user_id: userId,
          check_in: now.toISOString(),
          is_punctual: isPunctual,
          late_minutes: lateMinutes,
        })
        .select()
        .single();
      if (error) throw error;
      record = data as AttendanceRecord;
    }

    if (!record) throw new Error('Não foi possível registrar o ponto.');

    let xpEarned = 0;
    let bonusXp = 0;
    let comboMultiplier = 1.0;

    if (isPunctual) {
      // No caminho do servidor o streak já foi gravado na RPC.
      if (erroRpc) {
        const streak = await this.getOrCreateStreak(userId);
        const today = diaLocal(now);
        const lastDate = streak.last_punctual_date;

        let newCurrentStreak = streak.current_streak;
        if (lastDate === diaAnterior(now)) {
          newCurrentStreak = streak.current_streak + 1;
        } else if (lastDate !== today) {
          newCurrentStreak = 1;
        }

        streakMilestoneReached = newCurrentStreak > 0 &&
          newCurrentStreak % settings.streak_milestone === 0 &&
          newCurrentStreak > streak.current_streak;

        await supabase
          .from('attendance_streaks')
          .update({
            current_streak: newCurrentStreak,
            best_streak: Math.max(streak.best_streak, newCurrentStreak),
            last_punctual_date: today,
            total_punctual_days: streak.total_punctual_days + 1,
            updated_at: now.toISOString(),
          })
          .eq('user_id', userId);

        streakUpdated = true;
        newStreak = newCurrentStreak;
      }

      // Award XP for punctual check-in
      if (creditadoNoServidor) {
        xpEarned = creditadoNoServidor.xp;
        bonusXp = creditadoNoServidor.bonus;
        comboMultiplier = creditadoNoServidor.base > 0
          ? Number((xpEarned / creditadoNoServidor.base).toFixed(2))
          : 1.0;
      } else {
        let baseXp = settings.xp_punctual_checkin;

        // Bonus XP for milestone
        if (streakMilestoneReached) {
          baseXp += settings.xp_streak_bonus;
        }

        // O banco credita o XP e aplica o combo do servidor
        if (baseXp > 0) {
          const credit = await profilesService.addXp(userId, baseXp, 'punctual_checkin', { kind: 'checkin', sourceId: record.id });
          xpEarned = credit.earned;
          bonusXp = Math.max(credit.earned - baseXp, 0);
          comboMultiplier = Number((credit.earned / baseXp).toFixed(2));
        }
      }

      // Auto-update mission progress for punctual check-in
      await missionsService.incrementByMetricKey(userId, 'punctual_checkin', 1);
      await missionsService.incrementByMetricKey(userId, 'daily_checkin', 1);

      // Check for streak achievements
      try {
        await achievementsService.checkStreakAchievements(userId, newStreak);
      } catch (e) {
        logger.apiError("Failed to check streak achievements", e, "attendanceService");
      }

      // Send notification for milestone
      if (streakMilestoneReached) {
        await notificationsService.create({
          user_id: userId,
          title: '🔥 Streak de pontualidade!',
          message: `Incrível! Você atingiu ${newStreak} dias consecutivos de pontualidade!`,
          type: 'achievement',
          data: { streak: newStreak, xp_earned: xpEarned }
        });
      }
    } else if (erroRpc) {
      // Reset streak if late (o servidor já fez isso no caminho novo)
      const streak = await this.getOrCreateStreak(userId);
      if (streak.current_streak > 0) {
        await supabase
          .from('attendance_streaks')
          .update({ current_streak: 0, updated_at: now.toISOString() })
          .eq('user_id', userId);
      }
    }

    // Log audit
    await auditService.log({
      user_id: userId,
      action: 'profile_update',
      entity_type: 'attendance',
      entity_id: record.id,
      new_data: { 
        is_punctual: isPunctual, 
        late_minutes: lateMinutes,
        xp_earned: xpEarned,
        streak: newStreak
      }
    });

    // Chefao departamental: presenca pontual e uma das fontes de dano.
    void registrarDanoNoChefao({ source: 'attendance', sourceId: record.id });

    return {
      record: record as AttendanceRecord,
      isPunctual,
      lateMinutes,
      xpEarned,
      bonusXp,
      streakUpdated,
      newStreak,
      streakMilestoneReached,
      comboMultiplier
    };
  },

  async checkOut(userId: string): Promise<AttendanceRecord | null> {
    const todayRecord = await this.getTodayRecord(userId);
    if (!todayRecord || todayRecord.check_out) return null;

    // Caminho novo: a hora de saída também vem do servidor.
    const { error: erroRpc } = await supabase.rpc('attendance_check_out');
    if (!erroRpc) {
      return await this.getTodayRecord(userId);
    }
    if (!funcaoAusente(erroRpc)) throw new Error(erroRpc.message || 'Não foi possível registrar a saída.');

    const { data, error } = await supabase
      .from('attendance_records')
      .update({ check_out: new Date().toISOString() })
      .eq('id', todayRecord.id)
      .select()
      .single();

    if (error) throw error;

    return data as AttendanceRecord;
  },

  async getTeamAttendance(date?: string): Promise<{
    records: (AttendanceRecord & { profile?: { display_name: string; avatar_url: string | null } })[];
    punctualRate: number;
    totalCheckins: number;
  }> {
    const targetDate = date || diaLocal();

    // `attendance_records.user_id` referencia `auth.users`, nao `profiles`:
        // o embed `profiles:user_id(...)` falha com PGRST200.
        const { data, error } = await supabase
      .from('attendance_records')
          .select('*')
      .gte('check_in', inicioDoDia(targetDate))
      .lt('check_in', inicioDoDia(diaSeguinte(new Date(`${targetDate}T12:00:00-03:00`))))
      .order('check_in', { ascending: true });

    if (error) throw error;

        const baseRecords = (data || []) as AttendanceRecord[];
        const userIds = [...new Set(baseRecords.map(r => r.user_id))];
        const { data: profiles } = userIds.length
          ? await supabase
              .from('profiles')
              .select('id, display_name, avatar_url')
              .in('id', userIds)
          : { data: [] as { id: string; display_name: string | null; avatar_url: string | null }[] };
        const profileById = new Map(
      (profiles || []).map(p => [
        p.id,
        { display_name: p.display_name ?? '', avatar_url: p.avatar_url },
      ] as const),
    );

        const records = baseRecords.map(r => ({
          ...r,
          profile: profileById.get(r.user_id) ?? undefined,
        }));
    const punctualCount = records.filter(r => r.is_punctual).length;
    
    return {
      records,
      punctualRate: records.length > 0 ? (punctualCount / records.length) * 100 : 0,
      totalCheckins: records.length
    };
  },

  async getStreakLeaderboard(limit: number = 10): Promise<AttendanceStreak[]> {
    const { data, error } = await supabase
      .from('attendance_streaks')
      .select('*')
      .order('current_streak', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return (data || []) as AttendanceStreak[];
  }
};
