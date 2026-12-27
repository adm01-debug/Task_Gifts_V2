import { supabase } from "@/integrations/supabase/client";
import { diaLocal } from "@/lib/diaLocal";
import { usuarioDaSessao } from "@/lib/authSessao";
import { logger } from "@/services/loggingService";

export interface League {
  id: string;
  name: string;
  tier: number;
  icon: string;
  color: string;
  min_xp_weekly: number;
  promotion_slots: number;
  demotion_slots: number;
  xp_bonus_percent: number;
  created_at: string;
}

export interface UserLeague {
  id: string;
  user_id: string;
  league_id: string;
  week_start: string;
  weekly_xp: number;
  rank_in_league: number | null;
  promoted_at: string | null;
  demoted_at: string | null;
  created_at: string;
  updated_at: string;
  league?: League;
  profile?: {
    display_name: string | null;
    avatar_url: string | null;
    level: number;
  };
}

export interface LeagueHistory {
  id: string;
  user_id: string;
  from_league_id: string | null;
  to_league_id: string;
  change_type: 'promotion' | 'demotion' | 'initial';
  weekly_xp: number;
  week_date: string;
  created_at: string;
  from_league?: League;
  to_league?: League;
}

export const leaguesService = {
  async getAllLeagues(): Promise<League[]> {
    const { data, error } = await supabase
      .from("leagues")
      .select("*")
      .order("tier", { ascending: true });

    if (error) throw error;
    return (data ?? []) as League[];
  },

  async getMyLeague(): Promise<UserLeague | null> {
    const user = await usuarioDaSessao();
    if (!user) return null;

    const { data, error } = await supabase
      .from("user_leagues")
      .select(`
        *,
        league:leagues(*)
      `)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      // Initialize user in Bronze league (idempotent: safe under
      // concurrent calls because user_id has a UNIQUE constraint).
      return this.initializeUserLeague(user.id);
    }

    return data as unknown as UserLeague;
  },

  async ensureProfile(userId: string): Promise<void> {
    // The auth.users → public.profiles trigger normally creates a profile
    // on signup. If it's missing (trigger not recreated, or pre-existing
    // user from before the trigger was applied), we create the row here
    // using upsert on the primary key so the FK on user_leagues.user_id
    // → profiles.id is satisfied.
    const user = await usuarioDaSessao();
    if (!user) return;

    const email = user.email ?? "";
    const fallback = email.split("@")[0] || "user";
    const { error } = await supabase
      .from("profiles")
      .upsert(
        {
          id: userId,
          email,
          display_name: fallback,
        },
        { onConflict: "id", ignoreDuplicates: true }
      );

    if (error) {
      // Don't block initialization on a profiles issue — the FK below
      // will surface the real error if the profile really is missing.
      logger.warn(`ensureProfile soft-fail: ${error.message}`, "leaguesService");
    }
  },

  async initializeUserLeague(userId: string): Promise<UserLeague> {
    // Race-free placement into the Bronze league. The previous `upsert`
    // approach still produced 409 because PostgREST requires a unique
    // index with a known name and the inline `UNIQUE` on user_id is
    // anonymous. Strategy:
    //   1) Ensure the user has a profile (handles stale rows where the
    //      auth.users → public.profiles trigger didn't fire for any
    //      reason — without a profile, the user_leagues FK rejects).
    //   2) Single shot: try to INSERT; if it fails with 23505 (race winner
    //      already inserted), swallow the error.
    //   3) Always read the row back with the league relation.
    //   4) Append the `initial` history row only once.
    const { data: bronzeLeague } = await supabase
      .from("leagues")
      .select("*")
      .eq("tier", 1)
      .maybeSingle();

    if (!bronzeLeague) throw new Error("Liga Bronze não encontrada.");

    // Defense in depth: ensure a profile exists. The handle_new_user
    // trigger normally creates it on signup, but if it's missing for any
    // reason (e.g. trigger not yet recreated on the deployed DB), the FK
    // on user_leagues.user_id → profiles.id will reject the insert below.
    await this.ensureProfile(userId);

    const { error: insertError } = await supabase
      .from("user_leagues")
      .insert({
        user_id: userId,
        league_id: bronzeLeague.id,
        weekly_xp: 0,
      });

    // 409 = another concurrent call already inserted our row. Any other
    // error is real and should bubble up.
    if (insertError && insertError.code !== "23505") {
      throw insertError;
    }

    const { data, error } = await supabase
      .from("user_leagues")
      .select(`
        *,
        league:leagues(*)
      `)
      .eq("user_id", userId)
      .single();

    if (error) throw error;

    // Log initial placement only if this is the first time (no history row yet).
    const { data: existingHistory } = await supabase
      .from("league_history")
      .select("id")
      .eq("user_id", userId)
      .eq("change_type", "initial")
      .limit(1)
      .maybeSingle();

    if (!existingHistory) {
      const { error: historyError } = await supabase
        .from("league_history")
        .insert({
          user_id: userId,
          to_league_id: bronzeLeague.id,
          change_type: "initial",
          weekly_xp: 0,
          week_date: diaLocal(),
        });

      // 23505 here would mean another concurrent call already wrote the
      // history row — that's fine, treat as success.
      if (historyError && historyError.code !== "23505") {
        throw historyError;
      }
    }

    return data as unknown as UserLeague;
  },

  async getLeagueLeaderboard(leagueId: string, limit = 50): Promise<UserLeague[]> {
    const { data, error } = await supabase
      .from("user_leagues")
      .select(`
        *,
        league:leagues(*),
        profile:profiles(display_name, avatar_url, level)
      `)
      .eq("league_id", leagueId)
      .order("weekly_xp", { ascending: false })
      // Desempate estável: sem ele, empatados trocam de lugar a cada recarga
      // e a zona de promoção muda sozinha na tela.
      .order("created_at", { ascending: true })
      .order("user_id", { ascending: true })
      .limit(limit);

    if (error) throw error;
    return (data ?? []) as unknown as UserLeague[];
  },

  /**
   * Posição e total reais na liga, sobre todos os membros e não só os 50 do
   * placar. "À frente" usa a mesma ordem de `fechar_ciclo_ligas`.
   */
  async getColocacao(meu: UserLeague): Promise<{ posicao: number; total: number }> {
    const contar = () =>
      supabase
        .from("user_leagues")
        .select("user_id", { count: "exact", head: true })
        .eq("league_id", meu.league_id);

    const xp = meu.weekly_xp;
    // Aspas: o timestamp tem `:` e `.`, reservados na sintaxe do `or`.
    const criado = `"${meu.created_at}"`;
    const [total, aFrente] = await Promise.all([
      contar(),
      contar().or(
        `weekly_xp.gt.${xp},` +
          `and(weekly_xp.eq.${xp},created_at.lt.${criado}),` +
          `and(weekly_xp.eq.${xp},created_at.eq.${criado},user_id.lt.${meu.user_id})`,
      ),
    ]);

    if (total.error) throw total.error;
    if (aFrente.error) throw aFrente.error;
    return { posicao: (aFrente.count ?? 0) + 1, total: total.count ?? 0 };
  },

  async getMyLeagueHistory(limit = 10): Promise<LeagueHistory[]> {
    const user = await usuarioDaSessao();
    if (!user) return [];

    const { data, error } = await supabase
      .from("league_history")
      .select(`
        *,
        from_league:leagues!league_history_from_league_id_fkey(*),
        to_league:leagues!league_history_to_league_id_fkey(*)
      `)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw error;
    return (data ?? []) as unknown as LeagueHistory[];
  },

  async addWeeklyXP(userId: string, xpAmount: number): Promise<void> {
    // O credito e' atomico no servidor. O read-modify-write anterior nao podia
    // funcionar: `user_leagues` nao tem policy de UPDATE nem GRANT UPDATE para
    // authenticated, entao o PostgREST devolvia 0 linhas sem erro e o ranking
    // semanal ficava em zero para todo mundo (medido em producao em 2026-12-09:
    // 2 linhas, nenhuma com weekly_xp > 0).
    //
    // `xpAmount` continua na assinatura, mas a RPC ignora o valor desde
    // 20261242000000: `weekly_xp` e' recalculado da soma de `economy_grants`
    // (credit='xp') da semana, porque o parametro deixava qualquer usuario
    // autenticado forjar a propria pontuacao de liga.
    const creditar = () =>
      supabase.rpc("add_league_weekly_xp", { p_user_id: userId, p_xp: xpAmount });

    const { data, error } = await creditar();
    if (error) throw error;

    // Nenhuma linha = usuario ainda sem vinculo de liga: entra no tier de
    // entrada e credita de novo.
    if (!Array.isArray(data) || data.length === 0) {
      await this.initializeUserLeague(userId);
      const retry = await creditar();
      if (retry.error) throw retry.error;
    }
  },

  async getPromotionZone(leagueId: string): Promise<UserLeague[]> {
    const { data: league } = await supabase
      .from("leagues")
      .select("promotion_slots")
      .eq("id", leagueId)
      .maybeSingle();

    if (!league) return [];

    const { data, error } = await supabase
      .from("user_leagues")
      .select(`
        *,
        profile:profiles(display_name, avatar_url)
      `)
      .eq("league_id", leagueId)
      .order("weekly_xp", { ascending: false })
      .order("created_at", { ascending: true })
      .order("user_id", { ascending: true })
      .limit(league.promotion_slots);

    if (error) throw error;
    return (data ?? []) as unknown as UserLeague[];
  },

  async getDemotionZone(leagueId: string): Promise<UserLeague[]> {
    const { data: league } = await supabase
      .from("leagues")
      .select("demotion_slots")
      .eq("id", leagueId)
      .maybeSingle();

    if (!league || !league.demotion_slots) return [];

    const { data: allUsers } = await supabase
      .from("user_leagues")
      .select(`
        *,
        profile:profiles(display_name, avatar_url)
      `)
      .eq("league_id", leagueId)
      .order("weekly_xp", { ascending: true })
      .order("created_at", { ascending: false })
      .order("user_id", { ascending: false })
      .limit(league.demotion_slots);

    return (allUsers ?? []) as unknown as UserLeague[];
  },

  async createLeague(league: Omit<League, 'id' | 'created_at'>): Promise<League> {
    const { data, error } = await supabase
      .from("leagues")
      .insert(league)
      .select()
      .single();

    if (error) throw error;
    return data as League;
  },

  async updateLeague(id: string, league: Partial<Omit<League, 'id' | 'created_at'>>): Promise<League> {
    const { data, error } = await supabase
      .from("leagues")
      .update(league)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as League;
  },

  async deleteLeague(id: string): Promise<void> {
    const { error } = await supabase
      .from("leagues")
      .delete()
      .eq("id", id);

    if (error) throw error;
  },
};
