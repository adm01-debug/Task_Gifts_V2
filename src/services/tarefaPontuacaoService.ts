import { supabase } from "@/integrations/supabase/client";

/**
 * Parametros da pontuacao de tarefas do kit promo-tarefas.
 *
 * Antes os valores eram cravados no codigo do receptor (100% do XP e 50% das
 * moedas na conclusao atrasada). Agora o dono decide na tela e a funcao
 * `tarefa_pontuacao_salvar` grava um registro unico.
 */
export interface TarefaPontuacaoConfig {
  xp_padrao: number;
  coins_padrao: number;
  xp_por_hora_util_atraso: number;
  bonus_antecipacao_percent: number;
  percentual_xp_em_atraso: number;
  percentual_moedas_em_atraso: number;
  atualizado_em: string | null;
  atualizado_por: string | null;
}

export interface ColaboradorVinculo {
  dp_colaborador_id: string;
  user_id: string;
  email: string;
  vinculado_em: string;
  vinculado_por: string | null;
}

const CAMPOS_CONFIG =
  "xp_padrao, coins_padrao, xp_por_hora_util_atraso, bonus_antecipacao_percent, percentual_xp_em_atraso, percentual_moedas_em_atraso, atualizado_em, atualizado_por";

export const tarefaPontuacaoService = {
  async carregar(): Promise<TarefaPontuacaoConfig | null> {
    const { data, error } = await supabase
      .from("tarefa_pontuacao_config")
      .select(CAMPOS_CONFIG)
      .eq("id", true)
      .maybeSingle();
    if (error) throw error;
    return (data as TarefaPontuacaoConfig | null) ?? null;
  },

  async salvar(config: Omit<TarefaPontuacaoConfig, "atualizado_em" | "atualizado_por">): Promise<TarefaPontuacaoConfig> {
    const { data, error } = await supabase.rpc("tarefa_pontuacao_salvar", {
      p_xp_padrao: config.xp_padrao,
      p_coins_padrao: config.coins_padrao,
      p_xp_por_hora_util_atraso: config.xp_por_hora_util_atraso,
      p_bonus_antecipacao_percent: config.bonus_antecipacao_percent,
      p_percentual_xp_em_atraso: config.percentual_xp_em_atraso,
      p_percentual_moedas_em_atraso: config.percentual_moedas_em_atraso,
    } as never);
    if (error) throw error;
    return data as unknown as TarefaPontuacaoConfig;
  },

  async listarVinculos(): Promise<ColaboradorVinculo[]> {
    const { data, error } = await supabase
      .from("colaborador_vinculo")
      .select("dp_colaborador_id, user_id, email, vinculado_em, vinculado_por")
      .order("vinculado_em", { ascending: false });
    if (error) throw error;
    return (data ?? []) as ColaboradorVinculo[];
  },

  async vincular(dpColaboradorId: string, email: string): Promise<ColaboradorVinculo> {
    const { data, error } = await supabase.rpc("colaborador_vinculo_salvar", {
      p_dp_colaborador_id: dpColaboradorId,
      p_email: email,
    } as never);
    if (error) throw error;
    return data as unknown as ColaboradorVinculo;
  },
};
