/**
 * Configuração do teto de moedas por giro da Roleta da sorte.
 *
 * Motor PURO + persistência local tolerante a falhas. Nunca lança: entradas
 * hostis (NaN, negativos, texto, storage indisponível) caem no padrão seguro.
 */
import { supabase } from "@/integrations/supabase/client";
import { usuarioDaSessao } from "@/lib/authSessao";

export const DEFAULT_COINS_PER_SPIN_BUDGET = 30;
export const MIN_COINS_PER_SPIN_BUDGET = 1;
export const MAX_COINS_PER_SPIN_BUDGET = 10_000;

const STORAGE_KEY = "lucky_wheel_coins_per_spin_budget";

/** Normaliza qualquer entrada para um teto válido (ou `null` quando desligado). */
export function parseBudget(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const value = typeof raw === "number" ? raw : Number(String(raw).replace(",", "."));
  if (!Number.isFinite(value)) return null;
  if (value <= 0) return null;
  return Math.min(
    MAX_COINS_PER_SPIN_BUDGET,
    Math.max(MIN_COINS_PER_SPIN_BUDGET, Math.round(value * 100) / 100),
  );
}

export function loadBudget(): number {
  try {
    const parsed = parseBudget(localStorage.getItem(STORAGE_KEY));
    return parsed ?? DEFAULT_COINS_PER_SPIN_BUDGET;
  } catch {
    return DEFAULT_COINS_PER_SPIN_BUDGET;
  }
}

/** Persiste e devolve o valor efetivamente aplicado. */
export function saveBudget(raw: unknown): number {
  const parsed = parseBudget(raw) ?? DEFAULT_COINS_PER_SPIN_BUDGET;
  try {
    localStorage.setItem(STORAGE_KEY, String(parsed));
  } catch {
    /* storage indisponível: mantém apenas em memória */
  }
  return parsed;
}

/**
 * Fonte de verdade: `lucky_wheel_settings.coins_per_spin_budget` — o mesmo teto
 * consumido pela rotina SQL diária `raise_lucky_wheel_window_alerts`.
 * O localStorage vira apenas cache otimista para leitura offline.
 */
export async function fetchRemoteBudget(): Promise<number> {
  const { data, error } = await supabase
    .from("lucky_wheel_settings")
    .select("coins_per_spin_budget")
    .maybeSingle();
  if (error) throw error;
  const parsed = parseBudget(data?.coins_per_spin_budget);
  const applied = parsed ?? DEFAULT_COINS_PER_SPIN_BUDGET;
  saveBudget(applied);
  return applied;
}

export interface BudgetAuditEntry {
  id: string;
  oldBudget: number | null;
  newBudget: number;
  changedBy: string | null;
  changedAt: string;
}

/**
 * Trilha auditável das alterações do teto (`lucky_wheel_settings_audit`).
 * Nunca lança: falhas de permissão/rede devolvem lista vazia.
 */
export async function fetchBudgetHistory(limit = 5): Promise<BudgetAuditEntry[]> {
  try {
    const { data, error } = await supabase
      .from("lucky_wheel_settings_audit")
      .select("id, old_budget, new_budget, changed_by, changed_at")
      .order("changed_at", { ascending: false })
      .limit(Math.max(1, Math.min(50, Math.trunc(limit) || 5)));
    if (error) throw error;
    return (data || []).map((row) => ({
      id: String(row.id),
      oldBudget: parseBudget(row.old_budget),
      newBudget: parseBudget(row.new_budget) ?? DEFAULT_COINS_PER_SPIN_BUDGET,
      changedBy: row.changed_by ? String(row.changed_by) : null,
      changedAt: String(row.changed_at),
    }));
  } catch {
    return [];
  }
}

/** Persiste o teto no banco (upsert do registro único) e atualiza o cache local. */
export async function persistRemoteBudget(raw: unknown): Promise<number> {
  const applied = parseBudget(raw) ?? DEFAULT_COINS_PER_SPIN_BUDGET;
  const usuario = await usuarioDaSessao();
  const { error } = await supabase
    .from("lucky_wheel_settings")
    .upsert(
      {
        id: true,
        coins_per_spin_budget: applied,
        updated_by: usuario?.id ?? null,
      },
      { onConflict: "id" },
    );
  if (error) throw error;
  saveBudget(applied);
  return applied;
}
