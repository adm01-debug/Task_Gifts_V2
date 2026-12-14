import { supabase } from "@/integrations/supabase/client";
import { diaLocal } from "@/lib/diaLocal";
import { logger } from "./loggingService";

export interface UserCombo {
  id: string;
  user_id: string;
  combo_date: string;
  actions_count: number;
  current_multiplier: number;
  max_multiplier_reached: number;
  total_bonus_xp: number;
  last_action_at: string;
}

// Combo tiers configuration
export const COMBO_TIERS = [
  { minActions: 0, multiplier: 1.0, label: "Normal", color: "text-muted-foreground", bgColor: "bg-muted" },
  { minActions: 3, multiplier: 1.5, label: "Aquecendo", color: "text-blue-500", bgColor: "bg-blue-500/20" },
  { minActions: 5, multiplier: 2.0, label: "Em Chamas!", color: "text-warning-strong", bgColor: "bg-warning/10" },
  { minActions: 8, multiplier: 2.5, label: "Imparável!", color: "text-destructive", bgColor: "bg-destructive/10" },
  { minActions: 12, multiplier: 3.0, label: "LENDÁRIO!", color: "text-warning-strong", bgColor: "bg-warning/10" },
] as const;

export const comboService = {
  async getTodayCombo(userId: string): Promise<UserCombo | null> {
    const today = diaLocal();

    const { data, error } = await supabase
      .from("user_combos")
      .select("*")
      .eq("user_id", userId)
      .eq("combo_date", today)
      .maybeSingle();

    if (error) {
      logger.apiError("Error fetching combo", error, "comboService");
      return null;
    }

     return (data || null) as unknown as UserCombo;
  },

  async initTodayCombo(userId: string): Promise<UserCombo | null> {
    const today = diaLocal();

    const { data, error } = await supabase
      .from("user_combos")
      .insert({
        user_id: userId,
        combo_date: today,
        actions_count: 0,
        current_multiplier: 1.0,
        max_multiplier_reached: 1.0,
        total_bonus_xp: 0,
      })
      .select()
      .single();

    if (error) {
      logger.apiError("Error initializing combo", error, "comboService");
      return null;
    }

     return (data || null) as unknown as UserCombo;
  },

  getComboTier(actionsCount: number) {
    // Find the highest tier the user qualifies for
    for (let i = COMBO_TIERS.length - 1; i >= 0; i--) {
      if (actionsCount >= COMBO_TIERS[i].minActions) {
        return COMBO_TIERS[i];
      }
    }
    return COMBO_TIERS[0];
  },

  getNextTier(actionsCount: number) {
    const currentTierIndex = COMBO_TIERS.findIndex(
      (tier, i) =>
        actionsCount >= tier.minActions &&
        (i === COMBO_TIERS.length - 1 || actionsCount < COMBO_TIERS[i + 1].minActions)
    );

    if (currentTierIndex < COMBO_TIERS.length - 1) {
      return COMBO_TIERS[currentTierIndex + 1];
    }
    return null;
  },

  /**
   * Registra uma ação do dia no combo. O contador e o multiplicador agora sao
   * decididos no servidor, dentro de `economy_credit` (20261232060000), que e
   * quem credita todo XP. Aqui so devolvemos o estado atual do dia para a UI.
   * @deprecated nao grava mais em `user_combos`; use o retorno de addXp.
   */
  async registerAction(userId: string): Promise<{ combo: UserCombo | null }> {
    const combo = await this.getTodayCombo(userId);
    return { combo };
  },

  async getComboHistory(userId: string, days: number = 7): Promise<UserCombo[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const { data, error } = await supabase
      .from("user_combos")
      .select("*")
      .eq("user_id", userId)
      .gte("combo_date", diaLocal(startDate))
      .order("combo_date", { ascending: false });

    if (error) {
      logger.apiError("Error fetching combo history", error, "comboService");
      return [];
    }

    return (data || []) as UserCombo[];
  },
};
