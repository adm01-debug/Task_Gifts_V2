import { supabase } from "@/integrations/supabase/client";

export interface DirectDuel {
  id: string;
  challenger_id: string;
  opponent_id: string;
  status: 'pending' | 'accepted' | 'active' | 'completed' | 'declined' | 'cancelled';
  challenger_xp_start: number;
  opponent_xp_start: number;
  challenger_xp_gained: number;
  opponent_xp_gained: number;
  winner_id: string | null;
  xp_reward: number;
  coin_reward: number;
  duration_hours: number;
  message: string | null;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Janela em que o desfazer ainda é aceito (etapa 124). */
export const JANELA_DESFAZER_DUELO_MS = 15000;

/** Retorno de `settle_duel`: o duelo encerrado e o prêmio pago na chamada. */
export interface DueloSettled {
  id: string;
  status: DirectDuel["status"];
  winner_id: string | null;
  challenger_xp_gained: number;
  opponent_xp_gained: number;
  xp_pago: number;
  coins_pago: number;
}

export type FaseDoDuelo = "recusar" | "desfazer-recusa" | "cancelar" | "desfazer-cancelamento";

/** Status anterior de cada ação que o desfazer restaura. */
const STATUS_ANTERIOR: Record<"recusar" | "cancelar", DirectDuel["status"]> = {
  recusar: "declined",
  cancelar: "cancelled",
};

export interface DuelWithProfiles extends DirectDuel {
  challenger?: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
    level: number;
    xp: number;
  };
  opponent?: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
    level: number;
    xp: number;
  };
}

export const duelsService = {
  async getUserDuels(userId: string): Promise<DuelWithProfiles[]> {
    const { data, error } = await supabase
      .from("direct_duels")
      .select("*")
      .or(`challenger_id.eq.${userId},opponent_id.eq.${userId}`)
      .order("created_at", { ascending: false });

    if (error) throw error;

    // Fetch profiles for all duels
    const userIds = new Set<string>();
    data?.forEach(d => {
      userIds.add(d.challenger_id);
      userIds.add(d.opponent_id);
    });

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, level, xp")
      .in("id", Array.from(userIds));

    const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

    return (data || []).map(duel => ({
      ...duel,
      status: duel.status as DirectDuel['status'],
      challenger: profileMap.get(duel.challenger_id),
      opponent: profileMap.get(duel.opponent_id),
    }));
  },

  async getActiveDuel(userId: string): Promise<DuelWithProfiles | null> {
    const { data, error } = await supabase
      .from("direct_duels")
      .select("*")
      .or(`challenger_id.eq.${userId},opponent_id.eq.${userId}`)
      .in("status", ["pending", "accepted", "active"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    const userIds = [data.challenger_id, data.opponent_id];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, level, xp")
      .in("id", userIds);

    const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

    return {
      ...data,
      status: data.status as DirectDuel['status'],
      challenger: profileMap.get(data.challenger_id),
      opponent: profileMap.get(data.opponent_id),
    };
  },

  async getAllActiveDuels(): Promise<DuelWithProfiles[]> {
    const { data, error } = await supabase
      .from("direct_duels")
      .select("*")
      .in("status", ["active"])
      .order("created_at", { ascending: false });

    if (error) throw error;

    const userIds = new Set<string>();
    data?.forEach(d => {
      userIds.add(d.challenger_id);
      userIds.add(d.opponent_id);
    });

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, level, xp")
      .in("id", Array.from(userIds));

    const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

    return (data || []).map(duel => ({
      ...duel,
      status: duel.status as DirectDuel['status'],
      challenger: profileMap.get(duel.challenger_id),
      opponent: profileMap.get(duel.opponent_id),
    }));
  },

  async createDuel(
    challengerId: string,
    opponentId: string,
    durationHours: number = 24,
    message?: string
  ): Promise<DirectDuel> {
    // Get current XP for both users
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, xp")
      .in("id", [challengerId, opponentId]);

    const challengerXp = profiles?.find(p => p.id === challengerId)?.xp || 0;
    const opponentXp = profiles?.find(p => p.id === opponentId)?.xp || 0;

    const { data, error } = await supabase
      .from("direct_duels")
      .insert({
        challenger_id: challengerId,
        opponent_id: opponentId,
        challenger_xp_start: challengerXp,
        opponent_xp_start: opponentXp,
        duration_hours: durationHours,
        message: message || null,
        status: 'pending',
      })
      .select()
      .single();

    if (error) throw error;
    return { ...data, status: data.status as DirectDuel['status'] };
  },

  async acceptDuel(duelId: string): Promise<DirectDuel> {
    const now = new Date();
    const { data: duel } = await supabase
      .from("direct_duels")
      .select("duration_hours, challenger_id, opponent_id")
      .eq("id", duelId)
      .maybeSingle();

    if (!duel) throw new Error("Duelo não encontrado.");

    // Get fresh XP values
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, xp")
      .in("id", [duel.challenger_id, duel.opponent_id]);

    const challengerXp = profiles?.find(p => p.id === duel.challenger_id)?.xp || 0;
    const opponentXp = profiles?.find(p => p.id === duel.opponent_id)?.xp || 0;

    const endsAt = new Date(now.getTime() + duel.duration_hours * 60 * 60 * 1000);

    const { data, error } = await supabase
      .from("direct_duels")
      .update({
        status: 'active',
        starts_at: now.toISOString(),
        ends_at: endsAt.toISOString(),
        challenger_xp_start: challengerXp,
        opponent_xp_start: opponentXp,
      })
      .eq("id", duelId)
      .select()
      .single();

    if (error) throw error;
    return { ...data, status: data.status as DirectDuel['status'] };
  },

  async declineDuel(duelId: string): Promise<DirectDuel> {
    const { data, error } = await supabase
      .from("direct_duels")
      .update({ status: 'declined' })
      .eq("id", duelId)
      .select()
      .single();

    if (error) throw error;
    return { ...data, status: data.status as DirectDuel['status'] };
  },

  async cancelDuel(duelId: string): Promise<DirectDuel> {
    const { data, error } = await supabase
      .from("direct_duels")
      .update({ status: 'cancelled' })
      .eq("id", duelId)
      .select()
      .single();

    if (error) throw error;
    return { ...data, status: data.status as DirectDuel['status'] };
  },

  async restoreDuel(
    duelId: string,
    acao: "recusar" | "cancelar",
    userId: string,
  ): Promise<DirectDuel> {
    const { data: atual, error: erroLeitura } = await supabase
      .from("direct_duels")
      .select("id, status, challenger_id, opponent_id, updated_at")
      .eq("id", duelId)
      .maybeSingle();

    if (erroLeitura) throw erroLeitura;

    if (
      !atual ||
      atual.status !== STATUS_ANTERIOR[acao] ||
      (atual.challenger_id !== userId && atual.opponent_id !== userId)
    ) {
      throw new Error("O duelo mudou e não pode ser restaurado.");
    }

    const desde = Date.parse(atual.updated_at);
    if (!Number.isFinite(desde) || Date.now() - desde > JANELA_DESFAZER_DUELO_MS) {
      throw new Error("Passou do tempo de desfazer. O duelo não foi restaurado.");
    }

    const { data, error } = await supabase
      .from("direct_duels")
      .update({ status: "pending", updated_at: new Date().toISOString() })
      .eq("id", duelId)
      .eq("status", STATUS_ANTERIOR[acao])
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("O duelo mudou e não pode ser restaurado.");

    return { ...data, status: data.status as DirectDuel["status"] };
  },

  /**
   * Leva o XP atual para TODOS os duelos em andamento do usuário.
   *
   * Sem este gatilho `challenger_xp_gained`/`opponent_xp_gained` nunca saíam de
   * zero: o card mostrava 0 × 0 e a barra ficava em 50/50 durante todo o duelo.
   * Chamado a cada crédito de XP (best-effort: falha aqui não derruba o crédito).
   */
  async atualizarProgressoDoUsuario(userId: string, currentXp: number): Promise<void> {
    const { data, error } = await supabase
      .from("direct_duels")
      .select("id, challenger_id, opponent_id")
      .eq("status", "active")
      .or(`challenger_id.eq.${userId},opponent_id.eq.${userId}`);

    if (error) throw error;

    for (const duelo of data ?? []) {
      await this.updateDuelProgress(duelo.id, userId, currentXp);
    }
  },

  async updateDuelProgress(duelId: string, userId: string, currentXp: number): Promise<void> {
    const { data: duel } = await supabase
      .from("direct_duels")
      .select("*")
      .eq("id", duelId)
      .maybeSingle();

    if (!duel) return;

    const isChallenger = duel.challenger_id === userId;
    const xpGained = currentXp - (isChallenger ? duel.challenger_xp_start : duel.opponent_xp_start);

    await supabase
      .from("direct_duels")
      .update(isChallenger 
        ? { challenger_xp_gained: Math.max(0, xpGained) }
        : { opponent_xp_gained: Math.max(0, xpGained) }
      )
      .eq("id", duelId);
  },

  /**
   * Encerrar e pagar acontece no servidor (`settle_duel`): o cálculo do vencedor
   * por delta de XP, a trava de estado (`status = 'active'`) e o crédito de
   * `xp_reward`/`coin_reward` ficam num lugar só, e dois clientes encerrando ao
   * mesmo tempo pagam uma vez.
   */
  async completeDuel(duelId: string): Promise<DirectDuel> {
    const { error } = await supabase.rpc("settle_duel", { p_duel_id: duelId });

    if (error) throw error;

    const { data, error: erroLeitura } = await supabase
      .from("direct_duels")
      .select("*")
      .eq("id", duelId)
      .single();

    if (erroLeitura) throw erroLeitura;

    return { ...data, status: data.status as DirectDuel["status"] };
  },

  /**
   * O duelo termina no `ends_at` mesmo com o app fechado, então quem abre a tela
   * alimenta o progresso dos duelos em prazo e encerra no servidor os vencidos.
   */
  async settleDueDuels(userId: string, currentXp?: number): Promise<DueloSettled[]> {
    const { data, error } = await supabase
      .from("direct_duels")
      .select("*")
      .or(`challenger_id.eq.${userId},opponent_id.eq.${userId}`)
      .eq("status", "active");

    if (error) throw error;

    const agora = Date.now();
    const encerrados: DueloSettled[] = [];

    for (const duelo of (data ?? []) as DirectDuel[]) {
      const fim = duelo.ends_at ? Date.parse(duelo.ends_at) : NaN;

      if (Number.isFinite(fim) && fim <= agora) {
        const { data: resultado, error: erroEncerrar } = await supabase.rpc("settle_duel", {
          p_duel_id: duelo.id,
        });

        if (erroEncerrar) throw erroEncerrar;

        const linha = (Array.isArray(resultado) ? resultado[0] : resultado) as
          | DueloSettled
          | null;

        // `status` fica `completed` mesmo quando o servidor respondeu "já encerrado":
        // a RPC devolve o estado gravado e não paga de novo.
        if (linha) encerrados.push({ ...linha, status: "completed" });
        continue;
      }

      if (currentXp != null) {
        await this.updateDuelProgress(duelo.id, userId, currentXp);
      }
    }

    return encerrados;
  },

  async getPotentialOpponents(userId: string): Promise<Array<{
    id: string;
    display_name: string | null;
    avatar_url: string | null;
    level: number;
    xp: number;
  }>> {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, level, xp")
      .neq("id", userId)
      .order("xp", { ascending: false })
      .limit(20);

    if (error) throw error;
    return data || [];
  },
};
