import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type AuditAction = 
  | 'user_signup'
  | 'user_login'
  | 'profile_update'
  | 'xp_gained'
  | 'level_up'
  | 'coins_earned'
  | 'coins_spent'
  | 'quest_created'
  | 'quest_updated'
  | 'quest_deleted'
  | 'quest_assigned'
  | 'quest_completed'
  | 'kudos_given'
  | 'kudos_received'
  | 'achievement_unlocked'
  | 'streak_updated'
  | 'department_created'
  | 'department_updated'
  | 'team_member_added'
  | 'team_member_removed'
  | 'role_assigned'
  | 'role_removed';

export interface AuditLog {
  id: string;
  user_id: string;
  action: AuditAction;
  entity_type: string;
  entity_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface AuditLogInsert {
  user_id: string;
  action: AuditAction;
  entity_type: string;
  entity_id?: string | null;
  old_data?: Record<string, unknown> | null;
  new_data?: Record<string, unknown> | null;
  metadata?: Record<string, unknown>;
}

/**
 * `audit_logs.user_id` identifica quem sofreu o evento, mas a policy de INSERT
 * só aceita `user_id = auth.uid()` — eventos sobre outra pessoa (kudos recebido,
 * ponto lançado pelo gestor) chegavam aqui com o id do alvo e o banco recusava
 * sem devolver nada ao usuário. Grava-se o ator da sessão e o alvo fica em
 * `metadata.subject_user_id`.
 */
async function resolverAtor(userIdPedido: string): Promise<{ userId: string; metadata: Record<string, unknown> }> {
  let atorId: string | null = null;
  try {
    const { data } = await supabase.auth.getSession();
    atorId = data?.session?.user?.id ?? null;
  } catch {
    // Sem sessão legível o insert segue com o id pedido e a policy decide.
  }
  if (!atorId || atorId === userIdPedido) return { userId: userIdPedido, metadata: {} };
  return { userId: atorId, metadata: { subject_user_id: userIdPedido } };
}

// As listas não leem old_data, new_data, ip_address nem user_agent.
const COLUNAS_DA_LISTA = "id, user_id, action, entity_type, entity_id, metadata, created_at";

export const auditService = {
  async log(data: AuditLogInsert): Promise<void> {
    try {
      const { userId, metadata: metadataDoAtor } = await resolverAtor(data.user_id);

      const insertData = {
        user_id: userId,
        action: data.action,
        entity_type: data.entity_type,
        entity_id: data.entity_id ?? null,
        old_data: data.old_data ?? null,
        new_data: data.new_data ?? null,
        metadata: { ...(data.metadata ?? {}), ...metadataDoAtor },
        user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
      };

      const { error } = await supabase
        .from("audit_logs")
        .insert(insertData as Database["public"]["Tables"]["audit_logs"]["Insert"]);

      if (error) {
        // Auditoria não pode derrubar o fluxo do usuário, mas também não pode
        // sumir calada: "Entrar na conta" e "dar kudos" perdiam o registro sem
        // nenhum sinal em produção.
        console.warn("[auditService] insert failed:", error.message);
      }
    } catch (err) {
      console.warn("[auditService] unexpected error:", err);
    }
  },

  async getByUserId(userId: string, limit = 50): Promise<AuditLog[]> {
    const { data, error } = await supabase
      .from("audit_logs")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    
    if (error) throw error;
    return (data ?? []) as AuditLog[];
  },

  async getByAction(action: AuditAction, limit = 50): Promise<AuditLog[]> {
    const { data, error } = await supabase
      .from("audit_logs")
      .select(COLUNAS_DA_LISTA)
      .eq("action", action)
      .order("created_at", { ascending: false })
      .limit(limit);
    
    if (error) throw error;
    return (data ?? []) as AuditLog[];
  },

  async getByEntity(entityType: string, entityId: string, limit = 50): Promise<AuditLog[]> {
    const { data, error } = await supabase
      .from("audit_logs")
      .select("*")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .order("created_at", { ascending: false })
      .limit(limit);
    
    if (error) throw error;
    return (data ?? []) as AuditLog[];
  },

  async getRecent(limit = 100): Promise<AuditLog[]> {
    const { data, error } = await supabase
      .from("audit_logs")
      .select(COLUNAS_DA_LISTA)
      .order("created_at", { ascending: false })
      .limit(limit);
    
    if (error) throw error;
    return (data ?? []) as AuditLog[];
  },

  async getByDateRange(startDate: Date, endDate: Date, limit = 500): Promise<AuditLog[]> {
    const { data, error } = await supabase
      .from("audit_logs")
      .select(COLUNAS_DA_LISTA)
      .gte("created_at", startDate.toISOString())
      .lte("created_at", endDate.toISOString())
      .order("created_at", { ascending: false })
      .limit(limit);
    
    if (error) throw error;
    return (data ?? []) as AuditLog[];
  },

  // Helper methods for common audit events
  async logXpGain(userId: string, xpAmount: number, source: string): Promise<void> {
    await this.log({
      user_id: userId,
      action: 'xp_gained',
      entity_type: 'profile',
      entity_id: userId,
      new_data: { xp_amount: xpAmount, source },
    });
  },

  async logLevelUp(userId: string, oldLevel: number, newLevel: number): Promise<void> {
    await this.log({
      user_id: userId,
      action: 'level_up',
      entity_type: 'profile',
      entity_id: userId,
      old_data: { level: oldLevel },
      new_data: { level: newLevel },
    });
  },

  async logKudosGiven(fromUserId: string, toUserId: string, kudosId: string, badgeId?: string): Promise<void> {
    await this.log({
      user_id: fromUserId,
      action: 'kudos_given',
      entity_type: 'kudos',
      entity_id: kudosId,
      new_data: { to_user_id: toUserId, badge_id: badgeId },
    });
  },

  async logKudosReceived(toUserId: string, fromUserId: string, kudosId: string, badgeId?: string): Promise<void> {
    await this.log({
      user_id: toUserId,
      action: 'kudos_received',
      entity_type: 'kudos',
      entity_id: kudosId,
      new_data: { from_user_id: fromUserId, badge_id: badgeId },
    });
  },

  async logQuestCreated(userId: string, questId: string, questTitle: string): Promise<void> {
    await this.log({
      user_id: userId,
      action: 'quest_created',
      entity_type: 'quest',
      entity_id: questId,
      new_data: { title: questTitle },
    });
  },

  async logQuestCompleted(userId: string, questId: string, xpEarned: number, coinsEarned: number): Promise<void> {
    await this.log({
      user_id: userId,
      action: 'quest_completed',
      entity_type: 'quest',
      entity_id: questId,
      new_data: { xp_earned: xpEarned, coins_earned: coinsEarned },
    });
  },

  /** Historico de XP do usuario para a tela de estatisticas pessoais. */
  async listXpGained(userId: string, sinceIso: string): Promise<Array<{
    created_at: string;
    new_data: unknown;
    metadata: unknown;
  }>> {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('created_at, new_data, metadata')
      .eq('user_id', userId)
      .eq('action', 'xp_gained')
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data ?? [];
  },

  async logProfileUpdate(userId: string, oldData: Record<string, unknown>, newData: Record<string, unknown>): Promise<void> {
    await this.log({
      user_id: userId,
      action: 'profile_update',
      entity_type: 'profile',
      entity_id: userId,
      old_data: oldData,
      new_data: newData,
    });
  },

  async logStreakUpdate(userId: string, oldStreak: number, newStreak: number): Promise<void> {
    await this.log({
      user_id: userId,
      action: 'streak_updated',
      entity_type: 'profile',
      entity_id: userId,
      old_data: { streak: oldStreak },
      new_data: { streak: newStreak },
    });
  },
};
