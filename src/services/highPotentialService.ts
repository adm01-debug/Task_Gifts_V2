import { supabase } from "@/integrations/supabase/client";
import { diaLocal } from "@/lib/diaLocal";
import { logger } from "@/services/loggingService";
import { PROFILE_SAFE_COLUMNS } from "@/services/profilesService";

export interface HighPotentialScore {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  department?: string;
  position?: string;
  level: number;
  overallScore: number;
  factors: {
    performance: number;
    learning: number;
    engagement: number;
    consistency: number;
    collaboration: number;
    growth: number;
  };
  strengths: string[];
  readyFor: string[];
  riskOfLeaving: 'low' | 'medium' | 'high';
  recommendation: string;
}

export interface HiPoMetrics {
  // Performance metrics
  questsCompleted: number;
  goalsAchieved: number;
  goalsTotal: number;
  taskOnTimeRate: number;
  
  // Learning metrics
  trailsCompleted: number;
  trailsEnrolled: number;
  pdiProgress: number;
  certificationsCount: number;
  
  // Engagement metrics
  kudosReceived: number;
  kudosGiven: number;
  feedbacksGiven: number;
  checkinsCompleted: number;
  avgMood: number;
  
  // Consistency metrics
  attendanceRate: number;
  streak: number;
  bestStreak: number;
  
  // Collaboration metrics
  mentoringSessions: number;
  teamChallengesParticipated: number;
  
  // Growth metrics
  xpGained30Days: number;
  levelUpsLast90Days: number;
  nineBoxPosition?: { performance: number; potential: number };
}

const WEIGHTS = {
  performance: 0.25,
  learning: 0.20,
  engagement: 0.15,
  consistency: 0.15,
  collaboration: 0.10,
  growth: 0.15,
};

/**
 * Consulta de um lote por tabela. `kudosRecebidos`/`kudosDados` sao a mesma
 * tabela vista pelos dois lados (recebido por `to_user_id`, dado por
 * `from_user_id`); `mentorship_pairs` nao tem coluna de usuario unica.
 */
function consultaDoLote(tabela: string, userIds: string[], thirtyDaysAgo: Date) {
  switch (tabela) {
    case "goals":
      return supabase.from("goals").select("user_id, status").in("user_id", userIds);
    case "trail_enrollments":
      return supabase.from("trail_enrollments").select("user_id, completed_at").in("user_id", userIds);
    case "development_plans":
      return supabase
        .from("development_plans")
        .select("id, user_id")
        .in("user_id", userIds)
        .eq("status", "active");
    case "user_certifications":
      return supabase.from("user_certifications").select("user_id").in("user_id", userIds).eq("status", "active");
    case "kudosRecebidos":
      return supabase.from("kudos").select("to_user_id").in("to_user_id", userIds);
    case "kudosDados":
      return supabase.from("kudos").select("from_user_id").in("from_user_id", userIds);
    case "attendance_records":
      return supabase
        .from("attendance_records")
        .select("user_id, is_punctual")
        .in("user_id", userIds)
        .gte("check_in", thirtyDaysAgo.toISOString());
    case "mood_entries":
      return supabase
        .from("mood_entries")
        .select("user_id, mood_score")
        .in("user_id", userIds)
        .gte("entry_date", diaLocal(thirtyDaysAgo));
    case "task_scores":
      // task_scores so tem 'on_time'/'late' depois de concluida
      return supabase
        .from("task_scores")
        .select("user_id, is_late")
        .in("user_id", userIds)
        .in("status", ["on_time", "late"]);
    case "feedback_requests":
      return supabase
        .from("feedback_requests")
        .select("from_user_id")
        .in("from_user_id", userIds)
        .eq("status", "submitted");
    case "economy_grants":
      return supabase
        .from("economy_grants")
        .select("user_id, amount, created_at")
        .in("user_id", userIds)
        .eq("credit", "xp");
    case "checkins":
      return supabase.from("checkins").select("employee_id").in("employee_id", userIds).eq("status", "completed");
    case "nine_box_evaluations":
      return supabase
        .from("nine_box_evaluations")
        .select("user_id, performance_score, potential_score, created_at")
        .in("user_id", userIds)
        .order("created_at", { ascending: false });
    case "mentorship_pairs":
      return supabase.from("mentorship_pairs").select("mentor_id, apprentice_id").eq("status", "active");
    case "development_plan_actions":
      return supabase.from("development_plan_actions").select("plan_id, status");
    default:
      throw new Error(`tabela nao mapeada no lote de metricas: ${tabela}`);
  }
}

type PerfilParaMetricas = {
  quests_completed: number | null;
  streak: number | null;
  best_streak: number | null;
};

/** Metricas zeradas de quem nao tem perfil (mesmo formato de `getUserMetrics`). */
function metricasVazias(): HiPoMetrics {
  return {
    questsCompleted: 0,
    goalsAchieved: 0,
    goalsTotal: 0,
    taskOnTimeRate: 0,
    trailsCompleted: 0,
    trailsEnrolled: 0,
    pdiProgress: 0,
    certificationsCount: 0,
    kudosReceived: 0,
    kudosGiven: 0,
    feedbacksGiven: 0,
    checkinsCompleted: 0,
    avgMood: 3,
    attendanceRate: 0,
    streak: 0,
    bestStreak: 0,
    mentoringSessions: 0,
    teamChallengesParticipated: 0,
    xpGained30Days: 0,
    levelUpsLast90Days: 0,
    nineBoxPosition: undefined,
  };
}

export const highPotentialService = {
  async getUserMetrics(userId: string): Promise<HiPoMetrics> {
    const metricas = await this.getUserMetricsBatch([userId]);
    return metricas.get(userId) ?? metricasVazias();
  },

  /**
   * Mesmas metricas de `getUserMetrics`, para um lote de usuarios: uma consulta
   * por tabela em vez de ~15 por pessoa. O painel de altos potenciais chamava
   * `getUserMetrics` dentro do loop e gastava ~12 round-trips por colaborador.
   * A consulta de `profiles` NAO entra aqui (as policies de 360 nao a liberam em
   * lote); o chamador passa o perfil que ja tem em maos.
   */
  async getUserMetricsBatch(
    userIds: string[],
    perfis?: Map<string, PerfilParaMetricas>,
  ): Promise<Map<string, HiPoMetrics>> {
    if (userIds.length === 0) return new Map();

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const consulta = (tabela: string) => consultaDoLote(tabela, userIds, thirtyDaysAgo);

    const respostas = await Promise.all([
      consulta("goals"),
      consulta("trail_enrollments"),
      consulta("development_plans"),
      consulta("user_certifications"),
      consulta("kudosRecebidos"),
      consulta("kudosDados"),
      consulta("attendance_records"),
      consulta("mood_entries"),
      consulta("task_scores"),
      consulta("feedback_requests"),
      consulta("economy_grants"),
      consulta("checkins"),
      consulta("nine_box_evaluations"),
      consulta("mentorship_pairs"),
      consulta("development_plan_actions"),
    ]);

    const [goals, enrollments, pdiData, certs, kudosRecebidos, kudosDados, attendance, moods, taskScores,
      feedbacksGiven, xpGrants, checkins, nineBoxes, mentorship, planActions] =
      respostas.map((r) => r.data);

    // Percentual de PDI: so as acoes dos planos ativos do lote.
    const planosPorUsuario = new Map<string, string>();
    for (const plano of (pdiData ?? []) as Array<{ id: string; user_id: string }>) {
      if (!planosPorUsuario.has(plano.user_id)) planosPorUsuario.set(plano.user_id, plano.id);
    }
    const idsDePlanos = new Set(planosPorUsuario.values());
    const acoesPorPlano = new Map<string, { total: number; concluidas: number }>();
    for (const acao of (planActions ?? []) as Array<{ plan_id: string; status: string }>) {
      if (!idsDePlanos.has(acao.plan_id)) continue;
      const contagem = acoesPorPlano.get(acao.plan_id) ?? { total: 0, concluidas: 0 };
      contagem.total += 1;
      if (acao.status === "completed") contagem.concluidas += 1;
      acoesPorPlano.set(acao.plan_id, contagem);
    }

    // A 1a avaliacao de 9-box que aparece na lista (ordenada por created_at
    // desc) e a mais recente de cada pessoa.
    const nineBoxPorUsuario = new Map<string, { performance_score: number; potential_score: number }>();
    for (const nb of (nineBoxes ?? []) as Array<{ user_id: string; performance_score: number; potential_score: number }>) {
      if (!nineBoxPorUsuario.has(nb.user_id)) nineBoxPorUsuario.set(nb.user_id, nb);
    }

    // mentorship_pairs nao tem coluna de usuario unica: consulta por par.
    const sessoesPorUsuario = new Map<string, number>();
    for (const par of (mentorship ?? []) as Array<{ mentor_id: string | null; apprentice_id: string | null }>) {
      for (const id of [par.mentor_id, par.apprentice_id]) {
        if (id && userIds.includes(id)) sessoesPorUsuario.set(id, (sessoesPorUsuario.get(id) ?? 0) + 1);
      }
    }

    const agrupar = <T extends Record<string, unknown>>(linhas: T[] | null, chave: string) => {
      const mapa = new Map<string, T[]>();
      for (const linha of linhas ?? []) {
        const id = linha[chave] as string;
        const lista = mapa.get(id);
        if (lista) lista.push(linha);
        else mapa.set(id, [linha]);
      }
      return mapa;
    };

    const goalsPorUsuario = agrupar(goals as Array<Record<string, unknown>> | null, "user_id");
    const enrollmentsPorUsuario = agrupar(enrollments as Array<Record<string, unknown>> | null, "user_id");
    const attendancePorUsuario = agrupar(attendance as Array<Record<string, unknown>> | null, "user_id");
    const moodsPorUsuario = agrupar(moods as Array<Record<string, unknown>> | null, "user_id");
    const taskScoresPorUsuario = agrupar(taskScores as Array<Record<string, unknown>> | null, "user_id");
    const xpPorUsuario = agrupar(xpGrants as Array<Record<string, unknown>> | null, "user_id");
    const certsPorUsuario = agrupar(certs as Array<Record<string, unknown>> | null, "user_id");
    const checkinsPorUsuario = agrupar(checkins as Array<Record<string, unknown>> | null, "employee_id");
    const kudosRecebidosPorUsuario = agrupar(kudosRecebidos as Array<Record<string, unknown>> | null, "to_user_id");
    const kudosDadosPorUsuario = agrupar(kudosDados as Array<Record<string, unknown>> | null, "from_user_id");
    const feedbacksPorUsuario = agrupar(feedbacksGiven as Array<Record<string, unknown>> | null, "from_user_id");

    interface GoalData { status: string }
    interface EnrollmentData { completed_at: string | null }
    interface MoodData { mood_score: number }
    interface AttendanceData { is_punctual: boolean }

    const resultado = new Map<string, HiPoMetrics>();
    for (const userId of userIds) {
      const profile = perfis?.get(userId);
      const goalsData = (goalsPorUsuario.get(userId) ?? []) as unknown as GoalData[];
      const enrollmentsData = (enrollmentsPorUsuario.get(userId) ?? []) as unknown as EnrollmentData[];
      const attendanceData = (attendancePorUsuario.get(userId) ?? []) as unknown as AttendanceData[];
      const moodsData = (moodsPorUsuario.get(userId) ?? []) as unknown as MoodData[];
      const taskScoresData = (taskScoresPorUsuario.get(userId) ?? []) as unknown as Array<{ is_late: boolean | null }>;
      const xpGrantsData = (xpPorUsuario.get(userId) ?? []) as unknown as Array<{ amount: number | null; created_at: string }>;

      const planoId = planosPorUsuario.get(userId);
      const contagemPlano = planoId ? acoesPorPlano.get(planoId) : undefined;

      resultado.set(userId, {
        questsCompleted: profile?.quests_completed ?? 0,
        goalsAchieved: goalsData.filter((g) => g.status === "completed").length,
        goalsTotal: goalsData.length,
        taskOnTimeRate: taskScoresData.length > 0
          ? (taskScoresData.filter((t) => !t.is_late).length / taskScoresData.length) * 100
          : 0,

        trailsCompleted: enrollmentsData.filter((e) => e.completed_at).length,
        trailsEnrolled: enrollmentsData.length,
        pdiProgress: contagemPlano && contagemPlano.total > 0
          ? (contagemPlano.concluidas / contagemPlano.total) * 100
          : 0,
        certificationsCount: (certsPorUsuario.get(userId) ?? []).length,

        kudosReceived: (kudosRecebidosPorUsuario.get(userId) ?? []).length,
        kudosGiven: (kudosDadosPorUsuario.get(userId) ?? []).length,
        feedbacksGiven: (feedbacksPorUsuario.get(userId) ?? []).length,
        checkinsCompleted: (checkinsPorUsuario.get(userId) ?? []).length,
        avgMood: moodsData.length > 0
          ? moodsData.reduce((acc, m) => acc + m.mood_score, 0) / moodsData.length
          : 3,

        attendanceRate: attendanceData.length > 0
          ? (attendanceData.filter((a) => a.is_punctual).length / attendanceData.length) * 100
          : 0,
        streak: profile?.streak ?? 0,
        bestStreak: profile?.best_streak ?? 0,

        mentoringSessions: sessoesPorUsuario.get(userId) ?? 0,
        teamChallengesParticipated: 0, // sem tabela de participacao em desafio de equipe (weekly_challenges e duelo 1x1)

        xpGained30Days: xpGrantsData
          .filter((g) => new Date(g.created_at) >= thirtyDaysAgo)
          .reduce((acc, g) => acc + (g.amount || 0), 0),
        levelUpsLast90Days: 0, // profiles nao guarda historico de nivel; sem fonte confiavel
        nineBoxPosition: nineBoxPorUsuario.get(userId)
          ? {
              performance: nineBoxPorUsuario.get(userId)!.performance_score,
              potential: nineBoxPorUsuario.get(userId)!.potential_score,
            }
          : undefined,
      });
    }

    return resultado;
  },

  calculateFactorScores(metrics: HiPoMetrics): HighPotentialScore['factors'] {
    // Performance (0-100)
    const goalsRate = metrics.goalsTotal > 0 ? (metrics.goalsAchieved / metrics.goalsTotal) * 100 : 50;
    const performance = Math.min(100, (
      (metrics.questsCompleted * 2) + 
      (goalsRate * 0.5) + 
      (metrics.taskOnTimeRate * 0.3)
    ));

    // Learning (0-100)
    const trailsRate = metrics.trailsEnrolled > 0 ? (metrics.trailsCompleted / metrics.trailsEnrolled) * 100 : 0;
    const learning = Math.min(100, (
      (trailsRate * 0.4) + 
      (metrics.pdiProgress * 0.3) + 
      (metrics.certificationsCount * 10)
    ));

    // Engagement (0-100)
    const engagement = Math.min(100, (
      (metrics.kudosReceived * 5) + 
      (metrics.kudosGiven * 3) + 
      (metrics.feedbacksGiven * 5) +
      (metrics.checkinsCompleted * 5) + 
      ((metrics.avgMood / 5) * 20)
    ));

    // Consistency (0-100)
    const consistency = Math.min(100, (
      (metrics.attendanceRate * 0.5) + 
      (metrics.streak * 2) + 
      (metrics.bestStreak * 1)
    ));

    // Collaboration (0-100)
    const collaboration = Math.min(100, (
      (metrics.mentoringSessions * 15) + 
      (metrics.kudosGiven * 5) + 
      (metrics.teamChallengesParticipated * 10)
    ));

    // Growth (0-100)
    let growth = 50; // Base
    if (metrics.nineBoxPosition) {
      growth = ((metrics.nineBoxPosition.performance + metrics.nineBoxPosition.potential) / 10) * 100;
    }
    growth = Math.min(100, growth + (metrics.xpGained30Days / 100));

    return {
      performance: Math.round(performance),
      learning: Math.round(learning),
      engagement: Math.round(engagement),
      consistency: Math.round(consistency),
      collaboration: Math.round(collaboration),
      growth: Math.round(growth),
    };
  },

  calculateOverallScore(factors: HighPotentialScore['factors']): number {
    return Math.round(
      factors.performance * WEIGHTS.performance +
      factors.learning * WEIGHTS.learning +
      factors.engagement * WEIGHTS.engagement +
      factors.consistency * WEIGHTS.consistency +
      factors.collaboration * WEIGHTS.collaboration +
      factors.growth * WEIGHTS.growth
    );
  },

  determineStrengths(factors: HighPotentialScore['factors']): string[] {
    const strengths: string[] = [];
    const sortedFactors = Object.entries(factors)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3);

    const labels: Record<string, string> = {
      performance: 'Alta Performance',
      learning: 'Aprendizado Contínuo',
      engagement: 'Alto Engajamento',
      consistency: 'Consistência',
      collaboration: 'Colaboração',
      growth: 'Potencial de Crescimento',
    };

    sortedFactors.forEach(([key, value]) => {
      if (value >= 60) {
        strengths.push(labels[key]);
      }
    });

    return strengths;
  },

  determineReadyFor(overallScore: number, factors: HighPotentialScore['factors']): string[] {
    const readyFor: string[] = [];

    if (overallScore >= 80) {
      readyFor.push('Promoção imediata');
      readyFor.push('Projetos estratégicos');
    }
    if (overallScore >= 70) {
      readyFor.push('Liderança de equipe');
    }
    if (factors.learning >= 70) {
      readyFor.push('Mentoria de novos colaboradores');
    }
    if (factors.collaboration >= 70) {
      readyFor.push('Projetos cross-funcionais');
    }
    if (overallScore >= 60 && readyFor.length === 0) {
      readyFor.push('Desenvolvimento acelerado');
      readyFor.push('Job rotation');
    }

    return readyFor.slice(0, 3);
  },

  determineRiskOfLeaving(factors: HighPotentialScore['factors']): 'low' | 'medium' | 'high' {
    // High performers with low engagement are at risk
    if (factors.performance >= 70 && factors.engagement < 50) {
      return 'high';
    }
    if (factors.engagement < 40) {
      return 'high';
    }
    if (factors.engagement < 60) {
      return 'medium';
    }
    return 'low';
  },

  generateRecommendation(score: number, _factors: HighPotentialScore['factors'], risk: 'low' | 'medium' | 'high'): string {
    if (score >= 80 && risk === 'low') {
      return 'Star Player - Incluir em programa de sucessão e retenção máxima';
    }
    if (score >= 80 && risk !== 'low') {
      return 'Talento em risco - Ação urgente de retenção necessária';
    }
    if (score >= 70) {
      return 'Alto potencial - Investir em desenvolvimento acelerado';
    }
    if (score >= 60) {
      return 'Potencial promissor - Monitorar e desenvolver pontos fracos';
    }
    return 'Em desenvolvimento - Acompanhar progresso regularmente';
  },

  async identifyHighPotentials(departmentId?: string): Promise<HighPotentialScore[]> {
    // `team_members.user_id` e `user_positions.user_id` nao tem FK para
    // `profiles` (apontam para auth.users), entao os embeds
    // `team_members(...)`/`user_positions(...)` respondem PGRST200 e a consulta
    // inteira falhava, deixando o painel vazio. Busca em 3 queries + merge.
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, level, xp, coins, streak, best_streak, quests_completed, status, created_at, updated_at, birth_date, hire_date, last_access_at");

    if (!profiles) return [];

    // Filter by department if specified - use unknown first due to dynamic relation types
    type TeamMember = { department_id: string; departments: { name: string } | null };
    type UserPosition = { positions: { name: string } | null };

    const userIds = profiles.map((p) => p.id);
    const [{ data: teamMembers }, { data: userPositions }] = await Promise.all([
      supabase.from("team_members").select("user_id, department_id, departments(name)").in("user_id", userIds),
      supabase.from("user_positions").select("user_id, positions(name)").in("user_id", userIds),
    ]);

    const membersByUser = new Map<string, TeamMember[]>();
    for (const member of teamMembers ?? []) {
      const list = membersByUser.get(member.user_id) ?? [];
      list.push({
        department_id: member.department_id,
        departments: member.departments as unknown as { name: string } | null,
      });
      membersByUser.set(member.user_id, list);
    }

    const positionsByUser = new Map<string, UserPosition[]>();
    for (const userPosition of userPositions ?? []) {
      const list = positionsByUser.get(userPosition.user_id) ?? [];
      list.push({ positions: userPosition.positions as unknown as { name: string } | null });
      positionsByUser.set(userPosition.user_id, list);
    }

    let filteredProfiles = profiles.map((profile) => ({
      ...profile,
      team_members: membersByUser.get(profile.id) ?? [],
      user_positions: positionsByUser.get(profile.id) ?? [],
    }));

    if (departmentId) {
      filteredProfiles = filteredProfiles.filter((p) =>
        p.team_members.some((tm) => tm.department_id === departmentId),
      );
    }

    const results: HighPotentialScore[] = [];

    const selecionados = filteredProfiles.slice(0, 50); // Limit to 50 for performance
    const perfisParaMetricas = new Map<string, PerfilParaMetricas>(
      selecionados.map((p) => [p.id, p as unknown as PerfilParaMetricas]),
    );
    // Uma consulta por tabela para os 50 de uma vez, em vez de ~15 por pessoa.
    const metricasPorUsuario = await this.getUserMetricsBatch(
      selecionados.map((p) => p.id),
      perfisParaMetricas,
    );

    for (const profile of selecionados) {
      try {
        const metrics = metricasPorUsuario.get(profile.id) ?? (await this.getUserMetrics(profile.id));
        const factors = this.calculateFactorScores(metrics);
        const overallScore = this.calculateOverallScore(factors);
        const strengths = this.determineStrengths(factors);
        const readyFor = this.determineReadyFor(overallScore, factors);
        const risk = this.determineRiskOfLeaving(factors);
        const recommendation = this.generateRecommendation(overallScore, factors, risk);

        // Cast nested relations using unknown first for type safety
        const teamMembers = profile.team_members as unknown as TeamMember[] | null;
        const userPositions = profile.user_positions as unknown as UserPosition[] | null;
        results.push({
          userId: profile.id,
          displayName: profile.display_name || 'Usuário',
          avatarUrl: profile.avatar_url || undefined,
          department: teamMembers?.[0]?.departments?.name,
          position: userPositions?.[0]?.positions?.name,
          level: profile.level || 1,
          overallScore,
          factors,
          strengths,
          readyFor,
          riskOfLeaving: risk,
          recommendation,
        });
      } catch (err: unknown) {
        logger.apiError(`Processing high potential user ${profile.id}`, err, "HighPotentialService");
      }
    }

    // Sort by overall score descending
    return results.sort((a, b) => b.overallScore - a.overallScore);
  },

  async getTopHighPotentials(limit = 10, departmentId?: string): Promise<HighPotentialScore[]> {
    const allHiPos = await this.identifyHighPotentials(departmentId);
    return allHiPos.filter(h => h.overallScore >= 60).slice(0, limit);
  },
};
