import { supabase } from "@/integrations/supabase/client";
import { logger } from "./loggingService";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import { notificationsService } from "./notificationsService";
import { auditService } from "./auditService";
import { leaguesService } from "./leaguesService";
import { duelsService } from "./duelsService";

export type Profile = Tables<"profiles">;
export type ProfileInsert = TablesInsert<"profiles">;
export type ProfileUpdate = TablesUpdate<"profiles">;

/** Recorte mínimo exibível em rankings — apenas identidade visual. */
export interface PublicProfile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
}

/**
 * Evento de economia que autoriza um crédito.
 *
 * O valor NÃO é escolhido pelo cliente: `kind` + `sourceId` identificam o fato
 * já registrado no banco (conquista desbloqueada, quest concluída, kudos
 * enviado, check-in pontual...) e a função `economy_reward_source` resolve
 * quanto creditar. Ver `supabase/migrations/20261230000000_economia_valor_no_servidor.sql`.
 */
export interface EconomyEvent {
  kind:
    | "achiev"
    | "seasonal"
    | "quest"
    | "mission"
    | "checkin"
    | "kudos"
    | "onboard"
    | "mentoring"
    | "trail"
    | "campaign"
    | "weekly"
    | "challenge";
  sourceId: string;
  /** Bônus de combo em XP; o banco limita ao valor autorizado do evento. */
  bonus?: number;
}

/**
 * Colunas de `profiles` legíveis por qualquer usuário autenticado.
 *
 * CPF, e-mail pessoal, telefone, matrícula e tipo de contrato foram removidos
 * do GRANT de coluna no banco (LGPD): qualquer `select("*")` sobre `profiles`
 * agora falha com `permission denied`. Use `getMyPrivate()` para os próprios
 * dados sensíveis e a RPC `admin_profile_directory` para fluxos de gestão.
 */
export const PROFILE_SAFE_COLUMNS =
  "id, display_name, avatar_url, level, xp, coins, streak, best_streak, quests_completed, status, created_at, updated_at, birth_date, hire_date, last_access_at" as const;

/**
 * E-mail e dados pessoais saíram do SELECT de `profiles` para qualquer usuário
 * autenticado. Fluxos de gestão usam a RPC `admin_profile_directory`; o próprio
 * usuário usa `getMyPrivate()` (ou `supabase.auth.getUser()`).
 */

const PUBLIC_PROFILE_COLUMNS = PROFILE_SAFE_COLUMNS;

/** Dados pessoais sensíveis do próprio usuário logado. */
export interface PrivateProfile {
  id: string;
  email: string | null;
  personal_email: string | null;
  cpf: string | null;
  phone: string | null;
  employee_id: string | null;
  contract_type: string | null;
}

export const profilesService = {
  /**
   * Nomes e avatares de um conjunto de usuários.
   *
   * Lê da view pública: nunca devolve e-mail ou qualquer outro dado pessoal
   * que não seja exibível em ranking.
   */
  async getPublicByIds(ids: string[]): Promise<PublicProfile[]> {
    const unique = [...new Set(ids.filter(Boolean))];
    if (unique.length === 0) return [];

    const { data, error } = await supabase
      .from("profiles_public")
      .select("id, display_name, avatar_url")
      .in("id", unique);
    if (error) throw error;

    return ((data ?? []) as PublicProfile[]).filter((row) => !!row.id);
  },

   getById: async (id: string): Promise<Profile | null> => {
     try {
       const { data, error } = await supabase.from("profiles").select(PROFILE_SAFE_COLUMNS).eq("id", id).maybeSingle();
       if (error) throw error;
       return (data ?? null) as unknown as Profile | null;
     } catch (error) {
       logger.apiError("getProfileById", error, "ProfilesService");
       return null;
     }
   },

   getAll: async (): Promise<Profile[]> => {
     // Anexo B11: sem teto explicito o PostgREST corta em `max-rows` e a lista
     // chega truncada sem aviso. O teto declarado aqui e o mesmo limite do
     // servidor, entao o comportamento fica previsivel e documentado.
     const LIMITE_DE_LISTAGEM = 1000;
     const { data, error } = await supabase
       .from("profiles")
       .select(PUBLIC_PROFILE_COLUMNS)
       .order("xp", { ascending: false })
       .limit(LIMITE_DE_LISTAGEM);
     if (error) throw error;
     return (data ?? []) as unknown as Profile[];
   },

   /**
    * Dados pessoais sensíveis do próprio usuário (CPF, telefone, e-mail
    * pessoal, matrícula). Lido via função `SECURITY DEFINER` que filtra por
    * `auth.uid()` — não existe caminho para ler os dados de terceiros.
    */
   getMyPrivate: async (): Promise<PrivateProfile | null> => {
     try {
       const { data, error } = await supabase.rpc("get_my_profile_private");
       if (error) throw error;
       const rows = (data ?? []) as PrivateProfile[];
       return rows[0] ?? null;
     } catch (error) {
       logger.apiError("getMyPrivateProfile", error, "ProfilesService");
       return null;
     }
   },

   getLeaderboard: async (limit = 10): Promise<Profile[]> => {
     const { data, error } = await supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).order("xp", { ascending: false }).limit(limit);
     if (error) throw error;
     return (data ?? []) as unknown as Profile[];
   },

   getTopByLevel: async (limit = 20): Promise<Array<Pick<Profile, "id" | "display_name" | "level" | "xp">>> => {
     try {
       const { data, error } = await supabase
         .from("profiles")
         .select("id, display_name, level, xp")
         .order("level", { ascending: false })
         .limit(limit);
       if (error) throw error;
       return (data ?? []) as Array<Pick<Profile, "id" | "display_name" | "level" | "xp">>;
     } catch (error) {
       logger.apiError("getTopByLevel", error, "ProfilesService");
       return [];
     }
   },

  async update(id: string, updates: ProfileUpdate): Promise<Profile> {
    try {
      // Etapa 36: UPDATE por id com 0 linhas (registro removido ou RLS
      // filtrando) virava PGRST116 genérico. maybeSingle + mensagem diz o que
      // aconteceu.
      // Le antes para a trilha de auditoria mostrar de/para (getById nunca lanca).
      const antes = (await this.getById(id)) as unknown as Record<string, unknown> | null;
      const { data, error } = await supabase.from("profiles").update(updates).eq("id", id).select(PROFILE_SAFE_COLUMNS).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Perfil não encontrado ou sem permissão para alterar.");
      const depois = data as unknown as Record<string, unknown>;
      if (antes) {
        const anterior: Record<string, unknown> = {};
        const novo: Record<string, unknown> = {};
        for (const chave of Object.keys(updates)) {
          if (JSON.stringify(antes[chave]) !== JSON.stringify(depois[chave])) {
            anterior[chave] = antes[chave] ?? null;
            novo[chave] = depois[chave] ?? null;
          }
        }
        if (Object.keys(novo).length > 0) {
          // auditoria nao pode derrubar a edicao do perfil
          auditService.logProfileUpdate(id, anterior, novo).catch(() => {});
        }
      }
      return data as unknown as Profile;
    } catch (error) {
      logger.apiError("updateProfile", error, "ProfilesService");
      throw error;
    }
  },

  /**
   * Soma XP via RPC `add_xp` (SECURITY DEFINER). Preserva o contrato do
   * hook `useAddXp`: {@link { profile, leveledUp, newLevel }}.
   *
   * O valor NAO vem do cliente: `kind`/`sourceId` identificam o evento e o
   * banco resolve o quanto creditar (20261230000000). `xpAmount` fica apenas
   * como registro de auditoria/notificacao e nao e enviado ao servidor.
   *
   * A RPC devolve `amount` (creditado agora, ja com o bonus de combo do
   * servidor) e `already` (evento repetido); a UI mostra esses valores em vez
   * de recalcular o combo no cliente (20261232060000).
   */
  async addXp(id: string, _xpAmount: number, source?: string, event?: EconomyEvent): Promise<{ profile: Profile; leveledUp: boolean; newLevel?: number; earned: number; already: boolean }> {
      // Lê o perfil ANTES da RPC para comparar o nível pré-incremento
      const oldProfile = await this.getById(id);
    const { data, error } = await supabase.rpc("add_xp", {
      p_user_id: id,
      // "legacy" não existe em economy_reward_source e a RPC recusa a chamada;
      // "quest" é o kind genérico válido para crédito sem evento explícito.
      p_kind: event?.kind ?? "quest",
      p_source_id: event?.sourceId ?? source ?? "sem_evento",
      p_bonus: event?.bonus ?? 0,
    });
    if (error) throw error;
    const row = (data ?? [])[0] as { id: string; xp: number; level: number; amount?: number; already?: boolean } | undefined;
    if (!row) throw new Error("Perfil não encontrado.");

    const oldLevel = oldProfile?.level ?? row.level;
    const newLevel = row.level;
    const leveledUp = newLevel > oldLevel;
    // `amount` vem da RPC (20261232060000). Perfis anteriores a ela devolvem
    // as colunas antigas, entao o delta de XP continua como reserva.
    const credited = typeof row.amount === "number" ? row.amount : (row.xp ?? 0) - (oldProfile?.xp ?? 0);
    const earned = credited > 0 ? credited : 0;
    const already = row.already === true;

    if (earned > 0) {
      auditService.logXpGain(id, earned, source || "atividade").catch(() => {});
      notificationsService.notifyXpGain(id, earned, source || "atividade").catch(() => {});
      // O XP realmente creditado também alimenta o ciclo semanal da liga.
      // Sem isso `user_leagues.weekly_xp` ficava em 0 e o ranking de ligas
      // nunca refletia a atividade da semana.
      leaguesService.addWeeklyXP(id, earned).catch(() => {});
      // E alimenta o placar dos duelos em andamento do usuário (row.xp é o
      // total já creditado). Sem isso o duelo ficava 0 × 0 até o encerramento.
      duelsService.atualizarProgressoDoUsuario(id, row.xp).catch(() => {});
    }

    if (leveledUp) {
      auditService.logLevelUp(id, oldLevel, newLevel).catch(() => {});
      notificationsService.notifyLevelUp(id, newLevel).catch(() => {});
      // Integration with sound effects or celebrations can be triggered in UI
    }

    return { profile: { id: row.id, xp: row.xp, level: row.level } as unknown as Profile, leveledUp, newLevel: leveledUp ? newLevel : undefined, earned, already };
  },
  async addCoins(id: string, _coinsAmount: number, event?: EconomyEvent): Promise<Profile> {
    const { data, error } = await supabase.rpc("add_coins", {
      p_user_id: id,
      p_kind: event?.kind ?? "quest",
      p_source_id: event?.sourceId ?? "sem_evento",
    });
    if (error) throw error;
    const row = (data ?? [])[0] as { id: string; coins: number } | undefined;
    if (!row) throw new Error("Perfil não encontrado.");
    return { id: row.id, coins: row.coins } as unknown as Profile;
  },

  /**
   * Fecha a quest e credita XP+coins no banco, em um passo atomico
   * (`complete_quest_assignment`), evitando creditar sem fato previo.
   */
  async completeQuestAssignment(assignmentId: string): Promise<{ xp: number; level: number; coins: number; already: boolean }> {
    const { data, error } = await supabase.rpc("complete_quest_assignment", { p_assignment_id: assignmentId });
    if (error) throw error;
    const row = (data ?? [])[0] as { xp: number; level: number; coins: number; already: boolean } | undefined;
    if (!row) throw new Error("Atribuição não encontrada.");
    return { xp: row.xp, level: row.level, coins: row.coins, already: row.already };
  },

  async claimSeasonalReward(challengeId: string): Promise<{ xp: number; level: number; coins: number; already: boolean }> {
    const { data, error } = await supabase.rpc("claim_seasonal_reward", { p_challenge_id: challengeId });
    if (error) throw error;
    const row = (data ?? [])[0] as { xp: number; level: number; coins: number; already: boolean } | undefined;
    if (!row) throw new Error("Desafio não encontrado.");
    return { xp: row.xp, level: row.level, coins: row.coins, already: row.already };
  },

  /**
   * Rank do usuario na gamificacao inteira.
   *
   * Rank = 1 + quantos perfis tem mais XP que o meu, calculado com tres
   * contagens agregadas no servidor (nenhuma linha de perfil trafega). Empate
   * divide a posicao, sem depender da ordem de retorno das linhas.
   */
  async getRank(id: string): Promise<{ xp: number; rank: number | null; totalUsers: number; percentile: number | null }> {
    const { data: meuPerfil, error: erroPerfil } = await supabase
      .from("profiles")
      .select("xp")
      .eq("id", id)
      .single();
    if (erroPerfil) throw erroPerfil;

    const meuXp = meuPerfil?.xp ?? 0;

    const [acima, total] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }).gt("xp", meuXp),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
    ]);
    if (acima.error) throw acima.error;
    if (total.error) throw total.error;

    const totalUsers = total.count ?? 0;
    const rank = totalUsers > 0 ? (acima.count ?? 0) + 1 : null;
    const percentile =
      rank !== null && totalUsers > 0 ? Math.round(((totalUsers - rank) / totalUsers) * 100) : null;

    return { xp: meuXp, rank, totalUsers, percentile };
  },

  async incrementStreak(id: string): Promise<Profile> {
    const { data, error } = await supabase.rpc("increment_streak", { p_user_id: id });
    if (error) throw error;
    const row = (data ?? [])[0] as { id: string; streak: number; best_streak: number } | undefined;
    if (!row) throw new Error("Perfil não encontrado.");

    auditService.logStreakUpdate(id, Math.max(row.streak - 1, 0), row.streak).catch(() => {});
    return { id: row.id, streak: row.streak, best_streak: row.best_streak } as unknown as Profile;
  },

  async incrementQuestsCompleted(id: string): Promise<Profile> {
    const { data, error } = await supabase.rpc("increment_quests_completed", { p_user_id: id });
    if (error) throw error;
    const row = (data ?? [])[0] as { id: string; quests_completed: number } | undefined;
    if (!row) throw new Error("Perfil não encontrado.");
    return { id: row.id, quests_completed: row.quests_completed } as unknown as Profile;
  },
};
