import { supabase } from "@/integrations/supabase/client";

export interface CompetencyData {
  area: string;
  value: number;
  maxValue: number;
  icon: string;
}

/**
 * Os cinco conjuntos de dados de UMA pessoa. Existe para que o calculo das
 * competencias seja o mesmo no caminho de um usuario e no de um time inteiro.
 */
interface DadosDeCompetencia {
  moduleProgress: { score?: number | null; trail_modules?: unknown }[] | null;
  questAssignments: { custom_quests?: unknown }[] | null;
  userAchievements: { achievements?: unknown }[] | null;
  kudosReceived: { id: string }[] | null;
  attendanceStreak: { current_streak?: number | null; total_punctual_days?: number | null } | null;
}

/** Calculo puro: mesmas regras de antes, sem nenhuma consulta. */
function calcularCompetencias({
  moduleProgress,
  questAssignments,
  userAchievements,
  kudosReceived,
  attendanceStreak,
}: DadosDeCompetencia): CompetencyData[] {
  // Calculate competencies
  const competencies: CompetencyData[] = [];

  // 1. Conhecimento Técnico (based on completed modules with high scores)
  const moduleScores = moduleProgress?.map(m => m.score || 0) || [];
  const avgScore = moduleScores.length > 0 
    ? moduleScores.reduce((a, b) => a + b, 0) / moduleScores.length 
    : 0;
  const technicalValue = Math.min(100, (moduleProgress?.length || 0) * 10 + avgScore * 0.5);
  competencies.push({
    area: "Conhecimento Técnico",
    value: Math.round(technicalValue),
    maxValue: 100,
    icon: "📚"
  });

  // 2. Resolução de Problemas (based on quest completions by difficulty)
  const questsByDifficulty: Record<string, number> = {
    easy: 0,
    medium: 0,
    hard: 0,
    expert: 0
  };
  questAssignments?.forEach(q => {
    const questData = q.custom_quests as { difficulty?: string } | null;
    const difficulty = questData?.difficulty || 'easy';
    if (difficulty in questsByDifficulty) {
      questsByDifficulty[difficulty]++;
    }
  });
  const problemSolvingValue = Math.min(100, 
    questsByDifficulty.easy * 5 + 
    questsByDifficulty.medium * 10 + 
    questsByDifficulty.hard * 20 + 
    questsByDifficulty.expert * 30
  );
  competencies.push({
    area: "Resolução de Problemas",
    value: Math.round(problemSolvingValue),
    maxValue: 100,
    icon: "🧩"
  });

  // 3. Colaboração (based on kudos received)
  const collaborationValue = Math.min(100, (kudosReceived?.length || 0) * 15);
  competencies.push({
    area: "Colaboração",
    value: Math.round(collaborationValue),
    maxValue: 100,
    icon: "🤝"
  });

  // 4. Disciplina (based on attendance)
  const disciplineValue = Math.min(100, 
    (attendanceStreak?.current_streak || 0) * 5 + 
    (attendanceStreak?.total_punctual_days || 0) * 2
  );
  competencies.push({
    area: "Disciplina",
    value: Math.round(disciplineValue),
    maxValue: 100,
    icon: "⏰"
  });

  // 5. Liderança (based on achievements and mentorship)
  const leadershipAchievements = userAchievements?.filter(a => {
    const achievementData = a.achievements as { category?: string } | null;
    return achievementData?.category === 'leadership' || achievementData?.category === 'social';
  }).length || 0;
  const leadershipValue = Math.min(100, leadershipAchievements * 20 + (kudosReceived?.length || 0) * 5);
  competencies.push({
    area: "Liderança",
    value: Math.round(leadershipValue),
    maxValue: 100,
    icon: "👑"
  });

  // 6. Comunicação (based on content types completed - video, text presentations)
  const communicationModules = moduleProgress?.filter(m => {
    const moduleData = m.trail_modules as { content_type?: string } | null;
    return ['video', 'text', 'infographic'].includes(moduleData?.content_type || '');
  }).length || 0;
  const communicationValue = Math.min(100, communicationModules * 12);
  competencies.push({
    area: "Comunicação",
    value: Math.round(communicationValue),
    maxValue: 100,
    icon: "💬"
  });

  return competencies;
}

/** Uma consulta por tabela, para a lista inteira de usuarios. */
async function buscarDadosEmLote(userIds: string[]) {
  const [modulos, quests, conquistas, kudos, presencas] = await Promise.all([
    supabase
      .from("module_progress")
      .select(`
        id,
        user_id,
        score,
        completed_at,
        module_id,
        trail_modules!inner (
          content_type,
          xp_reward
        )
      `)
      .in("user_id", userIds)
      .not("completed_at", "is", null),
    supabase
      .from("quest_assignments")
      .select(`
        id,
        user_id,
        completed_at,
        custom_quests!inner (
          difficulty,
          xp_reward
        )
      `)
      .in("user_id", userIds)
      .not("completed_at", "is", null),
    supabase
      .from("user_achievements")
      .select(`
        id,
        user_id,
        achievements!inner (
          category,
          xp_reward
        )
      `)
      .in("user_id", userIds),
    supabase.from("kudos").select("id, badge_id, to_user_id").in("to_user_id", userIds),
    supabase
      .from("attendance_streaks")
      .select("user_id, current_streak, best_streak, total_punctual_days")
      .in("user_id", userIds),
  ]);

  const agrupar = <T extends Record<string, unknown>>(linhas: T[] | null, chave: string) => {
    const mapa = new Map<string, T[]>();
    for (const linha of linhas ?? []) {
      const id = linha[chave] as string | undefined;
      if (!id) continue;
      const lista = mapa.get(id);
      if (lista) lista.push(linha);
      else mapa.set(id, [linha]);
    }
    return mapa;
  };

  return {
    modulosPorUsuario: agrupar(modulos.data, "user_id"),
    questsPorUsuario: agrupar(quests.data, "user_id"),
    conquistasPorUsuario: agrupar(conquistas.data, "user_id"),
    kudosPorUsuario: agrupar(kudos.data, "to_user_id"),
    presencaPorUsuario: new Map(
      (presencas.data ?? []).map((linha) => [linha.user_id as string, linha]),
    ),
  };
}

export const competencyService = {
  /**
   * Um usuario: as mesmas cinco consultas de sempre, agora em paralelo.
   * Continua com `.eq()` proprio em vez de passar pelo lote, para nao mudar
   * nada para os outros chamadores.
   */
  async getUserCompetencies(userId: string): Promise<CompetencyData[]> {
    const [moduleProgress, questAssignments, userAchievements, kudosReceived, attendanceStreak] =
      await Promise.all([
        supabase
          .from("module_progress")
          .select(`
            id,
            score,
            completed_at,
            module_id,
            trail_modules!inner (
              content_type,
              xp_reward
            )
          `)
          .eq("user_id", userId)
          .not("completed_at", "is", null),
        supabase
          .from("quest_assignments")
          .select(`
            id,
            completed_at,
            custom_quests!inner (
              difficulty,
              xp_reward
            )
          `)
          .eq("user_id", userId)
          .not("completed_at", "is", null),
        supabase
          .from("user_achievements")
          .select(`
            id,
            achievements!inner (
              category,
              xp_reward
            )
          `)
          .eq("user_id", userId),
        supabase.from("kudos").select("id, badge_id").eq("to_user_id", userId),
        supabase
          .from("attendance_streaks")
          .select("current_streak, best_streak, total_punctual_days")
          .eq("user_id", userId)
          .maybeSingle(),
      ]);

    return calcularCompetencias({
      moduleProgress: moduleProgress.data,
      questAssignments: questAssignments.data,
      userAchievements: userAchievements.data,
      kudosReceived: kudosReceived.data,
      attendanceStreak: attendanceStreak.data,
    });
  },

  /**
   * Varios usuarios em CINCO consultas no total, nao cinco por pessoa.
   *
   * O painel de competencias da equipe rodava `for (const member of members)
   * await getUserCompetencies(member.id)`: 5 consultas por membro, uma esperando
   * a outra. Time de 40 pessoas = 200 ida-e-volta encadeados; a 100 ms de
   * latencia (celular em 4G) sao ~20 s de skeleton, e quanto maior o time pior,
   * justo quando o painel mais serve.
   */
  async getCompetenciesForUsers(userIds: string[]): Promise<Map<string, CompetencyData[]>> {
    const unicos = [...new Set(userIds)].filter(Boolean);
    const porUsuario = new Map<string, CompetencyData[]>();
    if (unicos.length === 0) return porUsuario;

    const dados = await buscarDadosEmLote(unicos);

    for (const userId of unicos) {
      porUsuario.set(
        userId,
        calcularCompetencias({
          moduleProgress: dados.modulosPorUsuario.get(userId) ?? [],
          questAssignments: dados.questsPorUsuario.get(userId) ?? [],
          userAchievements: dados.conquistasPorUsuario.get(userId) ?? [],
          kudosReceived: dados.kudosPorUsuario.get(userId) ?? [],
          attendanceStreak: dados.presencaPorUsuario.get(userId) ?? null,
        }),
      );
    }

    return porUsuario;
  },
};
