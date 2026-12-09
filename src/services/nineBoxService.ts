import { supabase } from "@/integrations/supabase/client";

export interface NineBoxEvaluation {
  id: string;
  user_id: string;
  evaluator_id: string;
  evaluation_period: string;
  performance_score: number;
  potential_score: number;
  box_position: number;
  performance_notes: string | null;
  potential_notes: string | null;
  goals_for_next_period: string[] | null;
  strengths: string[] | null;
  development_areas: string[] | null;
  created_at: string;
  updated_at: string;
  profiles?: {
    display_name: string;
    avatar_url: string | null;
    email: string;
  };
}

export interface NineBoxDistribution {
  distribution: Record<string, number>;
  total: number;
  labels: Record<string, string>;
}

export const BOX_LABELS: Record<number, { name: string; color: string; description: string }> = {
  1: { name: "Iceberg", color: "bg-destructive/10", description: "Baixo desempenho / baixo potencial" },
  2: { name: "Dilema", color: "bg-warning/10", description: "Médio desempenho / baixo potencial" },
  3: { name: "Profissional de Confiança", color: "bg-warning/10", description: "Alto desempenho / baixo potencial" },
  4: { name: "Enigma", color: "bg-warning/10", description: "Baixo desempenho / médio potencial" },
  5: { name: "Mantenedor", color: "bg-blue-400", description: "Médio desempenho / médio potencial" },
  6: { name: "Forte Desempenho", color: "bg-success/10", description: "Alto desempenho / médio potencial" },
  7: { name: "Diamante Bruto", color: "bg-purple-400", description: "Baixo desempenho / alto potencial" },
  8: { name: "Futuro Líder", color: "bg-success/10", description: "Médio desempenho / alto potencial" },
  9: { name: "Estrela", color: "bg-warning/10", description: "Alto desempenho / alto potencial" },
};

export const nineBoxService = {
  async getEvaluations(departmentId?: string, period?: string) {
    let query = supabase
      .from("nine_box_evaluations")
      .select("*")
      .order("created_at", { ascending: false });

    if (departmentId) {
      const { data: equipe, error: erroEquipe } = await supabase
        .from("team_members")
        .select("user_id")
        .eq("department_id", departmentId);
      if (erroEquipe) throw erroEquipe;
      const ids = (equipe ?? []).map((m) => (m as { user_id: string }).user_id);
      if (ids.length === 0) return [];
      query = query.in("user_id", ids);
    }

    if (period) {
      query = query.eq("evaluation_period", period);
    }

    const { data, error } = await query;
    if (error) throw error;
     return (data || []) as unknown as NineBoxEvaluation[];
  },

  async getLatestEvaluationByUser(userId: string) {
    const { data, error } = await supabase
      .from("nine_box_evaluations")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async createEvaluation(evaluation: {
    user_id: string;
    evaluator_id: string;
    evaluation_period: string;
    performance_score: number;
    potential_score: number;
    performance_notes?: string;
    potential_notes?: string;
    goals_for_next_period?: string[];
    strengths?: string[];
    development_areas?: string[];
  }) {
    const { data, error } = await supabase
      .from("nine_box_evaluations")
      .insert(evaluation)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async updateEvaluation(id: string, updates: Partial<NineBoxEvaluation>) {
    const { profiles: _profiles, ...columns } = updates;
    const { data, error } = await supabase
      .from("nine_box_evaluations")
      .update({ ...columns, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getDistribution(departmentId?: string, period?: string) {
    const { data, error } = await supabase
      .rpc("get_nine_box_distribution", {
        p_department_id: departmentId ?? undefined,
        p_period: period ?? undefined,
      });

    if (error) throw error;
    return data as unknown as NineBoxDistribution;
  },

  /** Avaliacoes mais recentes em posicoes de baixo desempenho (boxes 1 e 4). */
  async getLowPerformanceEvaluations() {
    const { data, error } = await supabase
      .from("nine_box_evaluations")
      .select("id, user_id, box_position, performance_score, potential_score, created_at")
      .in("box_position", [1, 4])
      .order("created_at", { ascending: false })
      .limit(10);
    if (error) throw error;
    return data ?? [];
  },

  async getAvailablePeriods() {
    const { data, error } = await supabase
      .from("nine_box_evaluations")
      .select("evaluation_period")
      .order("evaluation_period", { ascending: false });

    if (error) throw error;
    const periods = [...new Set(data?.map((d) => d.evaluation_period) || [])];
    return periods;
  },
};
