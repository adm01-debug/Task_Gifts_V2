import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/services/loggingService";

export type LuckyDropRarity = "common" | "rare" | "epic" | "legendary";
export type LuckyDropRewardType = "xp" | "coins";

export interface LuckyDropResult {
  claimId: string | null;
  rewardType: LuckyDropRewardType | null;
  amount: number;
  rarity: LuckyDropRarity | null;
  coins: number;
  xp: number;
  level: number;
  dailyLimitHit: boolean;
  alreadyProcessed: boolean;
}

export const LUCKY_DROP_ABERTURAS_POR_DIA = 3;

interface OpenLuckyDropRow {
  claim_id: string | null;
  reward_type: string | null;
  amount: number;
  rarity: string | null;
  coins: number;
  xp: number;
  level: number;
  daily_limit_hit: boolean;
  already_processed: boolean;
}

/**
 * Abre o lucky drop no servidor: o premio, o valor e o limite diario sao
 * decididos por `open_lucky_drop`. O cliente nunca escolhe a recompensa.
 */
export async function openLuckyDrop(): Promise<LuckyDropResult> {
  const { data, error } = await supabase.rpc("open_lucky_drop", {
    p_request_id: crypto.randomUUID(),
  });

  if (error) {
    logger.apiError("Erro ao abrir o lucky drop", error, "luckyDropService");
    throw new Error(error.message);
  }

  const bruto = data as unknown as OpenLuckyDropRow[] | OpenLuckyDropRow | null;
  const linha = Array.isArray(bruto) ? bruto[0] : bruto;

  if (!linha) {
    throw new Error("O lucky drop nao retornou resultado");
  }

  return {
    claimId: linha.claim_id,
    rewardType: (linha.reward_type as LuckyDropRewardType | null) ?? null,
    amount: linha.amount ?? 0,
    rarity: (linha.rarity as LuckyDropRarity | null) ?? null,
    coins: linha.coins ?? 0,
    xp: linha.xp ?? 0,
    level: linha.level ?? 1,
    dailyLimitHit: Boolean(linha.daily_limit_hit),
    alreadyProcessed: Boolean(linha.already_processed),
  };
}

/** Quantas aberturas o usuario ja fez hoje (RLS limita ao proprio usuario). */
export async function contarAberturasDoDia(): Promise<number> {
  const inicioDoDia = new Date();
  inicioDoDia.setHours(0, 0, 0, 0);

  const { count, error } = await supabase
    .from("lucky_drop_claims")
    .select("id", { count: "exact", head: true })
    .gte("created_at", inicioDoDia.toISOString());

  if (error) {
    logger.apiError("Erro ao contar aberturas do lucky drop", error, "luckyDropService");
    throw new Error(error.message);
  }

  return count ?? 0;
}
