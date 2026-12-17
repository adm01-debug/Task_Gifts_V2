import { supabase } from "@/integrations/supabase/client";

export interface WeeklyChallenge {
  id: string;
  challenger_id: string;
  opponent_id: string;
  week_start: string;
  week_end: string;
  challenger_xp_start: number;
  opponent_xp_start: number;
  challenger_xp_gained: number;
  opponent_xp_gained: number;
  xp_reward: number;
  coin_reward: number;
  winner_id: string | null;
  status: "active" | "completed" | "expired";
  created_at: string;
  updated_at: string;
}

export interface SettleResult {
  success: boolean;
  already: boolean;
  winner_id: string | null;
  challenger_xp_gained: number;
  opponent_xp_gained: number;
}

export const weeklyChallengesService = {
  /**
   * Cria (ou devolve) o duelo da semana. O servidor escolhe o oponente mais
   * proximo em XP e grava o XP inicial — o cliente nao define participante nem
   * placar.
   */
  async startChallenge(): Promise<{ created: boolean; challenge: WeeklyChallenge }> {
    const { data, error } = await supabase.rpc("weekly_challenge_start");

    if (error) throw error;
    return data as unknown as { created: boolean; challenge: WeeklyChallenge };
  },

  /**
   * Apura o duelo no servidor: calcula a variacao real de XP dos dois lados,
   * grava o vencedor, marca como completed e credita o premio (idempotente).
   */
  async settleChallenge(challengeId: string): Promise<SettleResult> {
    const { data, error } = await supabase.rpc("weekly_challenge_settle", {
      p_challenge_id: challengeId,
    });

    if (error) throw error;
    return data as unknown as SettleResult;
  },

  async getPastChallenges(userId: string, limit = 10): Promise<WeeklyChallenge[]> {
    const { data, error } = await supabase
      .from("weekly_challenges")
      .select("*")
      .or(`challenger_id.eq.${userId},opponent_id.eq.${userId}`)
      .in("status", ["completed", "expired"])
      .order("week_end", { ascending: false })
      .limit(limit);

    if (error) throw error;
    return (data || []) as WeeklyChallenge[];
  },
};
