import { supabase } from "@/integrations/supabase/client";
import { logger } from "./loggingService";

/** Item do catalogo (`public.power_ups`). */
export interface PowerUpCatalogItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  multiplier: number;
  duration_minutes: number;
  cost_coins: number;
  color: string;
  gradient: string;
  order_index: number;
}

/** Power-up vigente do usuario logado (RPC `my_active_power_up`). */
export interface ActivePowerUp {
  slug: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  gradient: string;
  multiplier: number;
  duration_minutes: number;
  expires_at: string;
  remaining_seconds: number;
}

/** Resposta da RPC `activate_power_up`. */
export interface PowerUpActivation {
  power_up: PowerUpCatalogItem;
  activated_at: string;
  expires_at: string;
  multiplier: number;
  coins: number;
}

/**
 * As excecoes da RPC vem em texto. A tela mostra a mensagem traduzida; erro de
 * infraestrutura nao ganha o texto cru do Postgres.
 */
function traduzErroDeAtivacao(mensagem: string): string {
  const mapa: Record<string, string> = {
    "ja existe power-up ativo": "Você já tem um power-up ativo. Espere ele terminar.",
    "moedas insuficientes": "Moedas insuficientes para ativar este power-up.",
    "power-up indisponivel": "Este power-up não está mais disponível.",
    "sessao ausente": "Sessao expirada. Entre novamente para continuar.",
  };
  for (const [chave, texto] of Object.entries(mapa)) {
    if (mensagem?.includes(chave)) return texto;
  }
  if (!mensagem) return "Não foi possível ativar o power-up.";
  return /function .* does not exist|failed to fetch|network/i.test(mensagem)
    ? "Não foi possível ativar o power-up."
    : mensagem;
}

export const powerUpService = {
  async getCatalog(): Promise<PowerUpCatalogItem[]> {
    const { data, error } = await supabase
      .from("power_ups")
      .select("id, slug, name, description, icon, multiplier, duration_minutes, cost_coins, color, gradient, order_index")
      .eq("is_active", true)
      .order("order_index", { ascending: true });

    if (error) {
      logger.apiError("Failed to load power-up catalog", error, "powerUpService");
      throw error;
    }
    return (data ?? []).map((item) => ({
      ...item,
      multiplier: Number(item.multiplier),
    })) as PowerUpCatalogItem[];
  },

  /** `null` quando o usuario nao tem power-up vigente. */
  async getActive(): Promise<ActivePowerUp | null> {
    const { data, error } = await supabase.rpc("my_active_power_up");
    if (error) {
      logger.apiError("Failed to load active power-up", error, "powerUpService");
      throw error;
    }
    return (data as ActivePowerUp | null) ?? null;
  },

  async activate(slug: string): Promise<PowerUpActivation> {
    const { data, error } = await supabase.rpc("activate_power_up", { _slug: slug });
    if (error) {
      throw new Error(traduzErroDeAtivacao(error.message));
    }
    if (!data) throw new Error("Não foi possível ativar o power-up.");
    const resposta = data as unknown as PowerUpActivation;
    return { ...resposta, multiplier: Number(resposta.multiplier) };
  },
};
