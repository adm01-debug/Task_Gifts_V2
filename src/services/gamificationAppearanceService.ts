import { supabase } from "@/integrations/supabase/client";

/**
 * Aparencia de jogo que o administrador pode cadastrar: tema, selo e titulo.
 *
 * Estas tres tabelas nasceram com o painel de gamificacao (migration
 * 20251223013914) e nunca tiveram leitor nem tela: o codigo usava apenas as
 * 48 conquistas de `achievements`. Aqui elas passam a ter administracao e
 * leitura pelo colaborador, sem substituir as conquistas — o que o admin
 * cadastrar aparece ao lado delas.
 */
export interface GamificationTheme {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean | null;
  color_primary: string | null;
  color_secondary: string | null;
  icon: string | null;
  department_id: string | null;
  created_by: string;
}

export interface CustomBadge {
  id: string;
  theme_id: string | null;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  rarity: string | null;
  category: string | null;
  xp_reward: number | null;
  coin_reward: number | null;
  is_active: boolean | null;
  order_index: number | null;
}

export interface CustomTitle {
  id: string;
  theme_id: string | null;
  name: string;
  prefix: string | null;
  suffix: string | null;
  description: string | null;
  icon: string | null;
  color: string | null;
  unlock_type: string | null;
  unlock_requirement: Record<string, number> | null;
  is_limited: boolean | null;
  max_holders: number | null;
  is_active: boolean | null;
  order_index: number | null;
}

export interface UserTitle {
  id: string;
  user_id: string;
  title_id: string | null;
  is_active: boolean | null;
  earned_at: string | null;
  expires_at: string | null;
  title?: Pick<CustomTitle, "name" | "prefix" | "suffix" | "icon" | "color"> | null;
}

export const RARIDADES = ["common", "uncommon", "rare", "epic", "legendary", "mythic"] as const;
export const ORIGENS_DO_TITULO = ["level", "achievement", "purchase", "manual", "event"] as const;

const ROTULO_RARIDADE: Record<string, string> = {
  common: "Comum",
  uncommon: "Incomum",
  rare: "Raro",
  epic: "Épico",
  legendary: "Lendário",
  mythic: "Mítico",
};

const ROTULO_ORIGEM: Record<string, string> = {
  level: "Nível",
  achievement: "Conquista",
  purchase: "Compra na loja",
  manual: "Concedido pelo admin",
  event: "Evento",
};

export const rotuloRaridade = (r: string | null) => (r ? (ROTULO_RARIDADE[r] ?? r) : "—");
export const rotuloOrigem = (o: string | null) => (o ? (ROTULO_ORIGEM[o] ?? o) : "—");

/** Nome do titulo ja montado com prefixo e sufixo, para exibir ao lado do nome. */
export function tituloCompleto(t: Pick<CustomTitle, "name" | "prefix" | "suffix">): string {
  return [t.prefix, t.name, t.suffix].filter(Boolean).join(" ");
}

export type ThemeInput = Pick<GamificationTheme, "name" | "created_by"> & Partial<Omit<GamificationTheme, "id" | "created_by">>;
export type BadgeInput = Pick<CustomBadge, "name"> & Partial<Omit<CustomBadge, "id">>;
export type TitleInput = Pick<CustomTitle, "name"> & Partial<Omit<CustomTitle, "id">>;

export const gamificationAppearanceService = {
  async listThemes(): Promise<GamificationTheme[]> {
    const { data, error } = await supabase
      .from("gamification_themes")
      .select("id, name, description, is_active, color_primary, color_secondary, icon, department_id, created_by")
      .order("name", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },

  async listBadges(): Promise<CustomBadge[]> {
    const { data, error } = await supabase
      .from("custom_badges")
      .select("*")
      .order("order_index", { ascending: true })
      .order("name", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },

  async listTitles(): Promise<CustomTitle[]> {
    const { data, error } = await supabase
      .from("custom_titles")
      .select("*")
      .order("order_index", { ascending: true })
      .order("name", { ascending: true });
    if (error) throw error;
    return (data ?? []) as CustomTitle[];
  },

  async saveTheme(input: ThemeInput & { id?: string }): Promise<GamificationTheme> {
    const { id, ...campos } = input;
    if (id) {
      const { data, error } = await supabase.from("gamification_themes").update(campos).eq("id", id).select().single();
      if (error) throw error;
      return data as GamificationTheme;
    }
    const { data, error } = await supabase.from("gamification_themes").insert(campos).select().single();
    if (error) throw error;
    return data as GamificationTheme;
  },

  async removeTheme(id: string): Promise<void> {
    const { error } = await supabase.from("gamification_themes").delete().eq("id", id);
    if (error) throw error;
  },

  async saveBadge(input: BadgeInput & { id?: string }): Promise<CustomBadge> {
    const { id, ...campos } = input;
    if (id) {
      const { data, error } = await supabase.from("custom_badges").update(campos).eq("id", id).select().single();
      if (error) throw error;
      return data as CustomBadge;
    }
    const { data, error } = await supabase.from("custom_badges").insert(campos).select().single();
    if (error) throw error;
    return data as CustomBadge;
  },

  async removeBadge(id: string): Promise<void> {
    const { error } = await supabase.from("custom_badges").delete().eq("id", id);
    if (error) throw error;
  },

  async saveTitle(input: TitleInput & { id?: string }): Promise<CustomTitle> {
    const { id, ...campos } = input;
    if (id) {
      const { data, error } = await supabase.from("custom_titles").update(campos).eq("id", id).select().single();
      if (error) throw error;
      return data as CustomTitle;
    }
    const { data, error } = await supabase.from("custom_titles").insert(campos).select().single();
    if (error) throw error;
    return data as CustomTitle;
  },

  async removeTitle(id: string): Promise<void> {
    const { error } = await supabase.from("custom_titles").delete().eq("id", id);
    if (error) throw error;
  },

  /** Titulos que o usuario logado ja recebeu (RLS de `user_titles` limita ao proprio). */
  async listMyTitles(userId: string): Promise<UserTitle[]> {
    const { data, error } = await supabase
      .from("user_titles")
      .select("*, title:custom_titles(name, prefix, suffix, icon, color)")
      .eq("user_id", userId)
      .order("earned_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as UserTitle[];
  },

  /**
   * Pessoas para escolher ao conceder um titulo. Vem da RPC de gestao porque
   * a policy de `profiles_public` nao lista todo mundo para quem e admin.
   */
  async listPessoas(): Promise<{ id: string; display_name: string; email: string | null }[]> {
    const { data, error } = await supabase.rpc("admin_profile_directory");
    if (error) throw error;
    return ((data ?? []) as { id: string; display_name: string; email: string }[])
      .map((p) => ({ id: p.id, display_name: p.display_name ?? "Sem nome", email: p.email ?? null }))
      .sort((a, b) => a.display_name.localeCompare(b.display_name, "pt-BR"));
  },

  /** Todos os titulos concedidos, para o admin ver quem tem o que. */
  async listAllUserTitles(): Promise<UserTitle[]> {
    const { data, error } = await supabase
      .from("user_titles")
      .select("id, user_id, title_id, is_active, earned_at, expires_at, title:custom_titles(name, prefix, suffix, icon, color)")
      .order("earned_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return (data ?? []) as unknown as UserTitle[];
  },

  /** Concede um titulo a uma pessoa. Fica so para o admin (policy de `user_titles`). */
  async grantTitle(userId: string, titleId: string): Promise<void> {
    const { error } = await supabase.from("user_titles").insert({ user_id: userId, title_id: titleId });
    if (error) throw error;
  },

  async revokeTitle(userTitleId: string): Promise<void> {
    const { error } = await supabase.from("user_titles").delete().eq("id", userTitleId);
    if (error) throw error;
  },
};