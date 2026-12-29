import { supabase } from "@/integrations/supabase/client";
import { notificationsService } from "./notificationsService";
import { auditService } from "./auditService";
import { logger } from "./loggingService";


/** As exceções da RPC vêm em texto; a tela mostra a mensagem como está. */
function traduzErroDeCompra(mensagem: string): string {
  const mapa: Record<string, string> = {
    "coins insuficientes": "Moedas insuficientes.",
    "estoque insuficiente": "Estoque insuficiente.",
    "recompensa indisponivel": "Esta recompensa não está mais disponível.",
    "recompensa nao encontrada": "Recompensa não encontrada.",
    "quantidade invalida": "Quantidade inválida.",
    "promocao esgotada": "A promoção terminou. O desconto não está mais disponível.",
    "preco mudou": "O preço mudou desde que você abriu o resgate. Confira o novo valor e confirme de novo.",
    "nao autenticado": "Sessão expirada. Entre novamente para continuar.",
  };
  for (const [chave, texto] of Object.entries(mapa)) {
    if (mensagem?.includes(chave)) return texto;
  }
  // Erro de infraestrutura (função ausente, rede) não ganha a mensagem crua do
  // Postgres na tela.
  if (!mensagem) return "Não foi possível concluir o resgate.";
  return /function .* does not exist|failed to fetch|network/i.test(mensagem)
    ? "Não foi possível concluir o resgate."
    : mensagem;
}

type ArgsDoResgate = { p_reward_id: string; p_quantity: number; p_request_id: string | null };

/** RPC que ainda não está nos tipos gerados do banco. */
type RpcSemTipo = (
  nome: string,
  args: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;

/**
 * Com o total que a tela mostrou, o banco recusa a compra que cobraria mais
 * (promoção venceu com o diálogo aberto). O valor só serve para recusar: preço
 * nunca vem do cliente. Sem a migration 20261301200200, cai na compra de sempre.
 */
async function chamarResgate(args: ArgsDoResgate, totalExibido?: number) {
  if (totalExibido !== undefined) {
    const rpc = supabase.rpc.bind(supabase) as unknown as RpcSemTipo;
    const resposta = await rpc("purchase_shop_reward_com_teto", { ...args, p_total_maximo: totalExibido });
    if (resposta.error?.code !== "PGRST202" && resposta.error?.code !== "42883") return resposta;
  }
  return supabase.rpc("purchase_shop_reward", args);
}

/** Auditoria e notificação da compra. */
async function registrarEfeitosDaCompra(
  userId: string,
  rewardId: string,
  purchaseId: string,
  totalCoins: number,
  quantity: number,
  nomeConhecido?: string,
): Promise<void> {
  let nome = nomeConhecido;
  if (!nome) {
    const { data: reward } = await supabase
      .from("shop_rewards")
      .select("name")
      .eq("id", rewardId)
      .maybeSingle();
    nome = (reward as { name?: string } | null)?.name ?? "Recompensa";
  }

  try {
    await auditService.log({
      user_id: userId,
      action: "coins_spent",
      entity_type: "shop_purchase",
      entity_id: purchaseId,
      new_data: { reward_name: nome, quantity, total_coins: totalCoins },
    });
  } catch (e) {
    logger.apiError("Failed to audit purchase", e, "shopService");
  }

  try {
    await notificationsService.create({
      user_id: userId,
      type: "achievement",
      title: "🛍️ Compra Realizada!",
      message: `Você resgatou: ${nome}`,
      data: { purchase_id: purchaseId, reward_id: rewardId, reward_name: nome, total_coins: totalCoins },
    });
  } catch (e) {
    logger.apiError("Failed to create purchase notification", e, "shopService");
  }
}


export type RewardCategory = "product" | "benefit" | "experience";
export type RewardRarity = "common" | "rare" | "epic" | "legendary";
export type PurchaseStatus = "pending" | "approved" | "delivered" | "cancelled";

export interface ShopPromotion {
  id: string;
  reward_id: string;
  title: string;
  description: string | null;
  discount_percent: number | null;
  discount_coins: number | null;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  max_claims: number | null;
  current_claims: number;
  created_at: string;
  updated_at: string;
  reward?: ShopReward;
  request_id?: string | null;
}

export interface ShopReward {
  id: string;
  name: string;
  description: string | null;
  category: RewardCategory;
  price_coins: number;
  stock: number | null;
  image_url: string | null;
  rarity: RewardRarity;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ShopPurchase {
  id: string;
  user_id: string;
  reward_id: string;
  status: PurchaseStatus;
  quantity: number;
  total_coins: number;
  notes: string | null;
  created_at: string;
  processed_at: string | null;
  processed_by: string | null;
  reward?: ShopReward;
  /** Governança de resgate (preenchido pela análise de risco por IA). */
  risk_score?: number | null;
  risk_level?: "low" | "medium" | "high" | "critical" | null;
  risk_factors?: unknown;
  ai_summary?: string | null;
  risk_analyzed_at?: string | null;
  requires_dual_approval?: boolean;
  first_approver_id?: string | null;
}

// Input types for mutations (without auto-generated fields)
export interface PurchaseResult {
  purchase: ShopPurchase;
  /** true quando o servidor reconheceu a chave de idempotencia e nao cobrou de novo. */
  alreadyProcessed: boolean;
}

export type CreateRewardInput = Omit<ShopReward, "id" | "created_at" | "updated_at">;
export type UpdateRewardInput = Partial<CreateRewardInput>;

// Colunas reais de shop_promotions: o tipo gerado do banco rejeita chaves extras.
type PromotionColumns = Pick<
  PromotionQueryResult,
  "reward_id" | "title" | "description" | "discount_percent" | "discount_coins" | "starts_at" | "ends_at" | "is_active" | "max_claims"
>;
export type CreatePromotionInput = PromotionColumns;
export type UpdatePromotionInput = Partial<Omit<CreatePromotionInput, "reward_id">>;

// Query result types for supabase joins
interface PurchaseQueryResult extends Omit<ShopPurchase, 'reward'> {
  reward: ShopReward;
}

interface PromotionQueryResult extends Omit<ShopPromotion, 'reward'> {
  reward: ShopReward;
}

export const shopService = {
  // Get all active rewards
  async getRewards(): Promise<ShopReward[]> {
    const { data, error } = await supabase
      .from("shop_rewards")
      .select("*")
      .eq("is_active", true)
      .order("rarity", { ascending: false })
      .order("price_coins", { ascending: true });

    if (error) throw error;
    return (data || []) as ShopReward[];
  },

  // Get rewards by category
  async getRewardsByCategory(category: RewardCategory): Promise<ShopReward[]> {
    const { data, error } = await supabase
      .from("shop_rewards")
      .select("*")
      .eq("is_active", true)
      .eq("category", category)
      .order("price_coins", { ascending: true });

    if (error) throw error;
    return (data || []) as ShopReward[];
  },

  // Get user's purchases
  // Paginado + colunas explicitas (etapa 132): o historico crescia sem teto e
  // `reward:*` repetia todas as colunas da recompensa em cada linha. O `id`
  // desempata o created_at para a pagina nao trocar de ordem entre consultas.
  async getUserPurchases(userId: string, inicio = 0, limite = 50): Promise<ShopPurchase[]> {
    const { data, error } = await supabase
      .from("shop_purchases")
      .select("id, user_id, reward_id, status, quantity, total_coins, created_at, requires_dual_approval, first_approver_id, reward:shop_rewards(id, name, image_url, price_coins, category)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(inicio, inicio + limite - 1);

    if (error) throw error;
    return (data || []).map((row) => {
      const p = row as unknown as PurchaseQueryResult;
      return {
        ...p,
        reward: p.reward as ShopReward,
      };
    }) as ShopPurchase[];
  },

  // Purchase a reward
  async purchaseReward(
    userId: string,
    rewardId: string,
    quantity: number = 1,
    requestId?: string,
    totalExibido?: number
  ): Promise<PurchaseResult> {
    // Uma transacao no banco decide preco, promocao, estoque, debito e
    // registro da compra (supabase/migrations/20261232000000). O cliente manda
    // a recompensa e a quantidade: preco nunca vem daqui.
    // request_id e a chave de idempotencia: repetir a mesma operacao devolve a
    // compra original em vez de cobrar duas vezes.
     
    const { data: viaRpc, error: erroRpc } = await chamarResgate(
      { p_reward_id: rewardId, p_quantity: quantity, p_request_id: requestId ?? null },
      totalExibido,
    );

    if (!erroRpc) {
      const resultado = (Array.isArray(viaRpc) ? viaRpc[0] : viaRpc) as
        | { purchase_id: string; total_coins: number; already_processed?: boolean }
        | undefined;
      if (!resultado?.purchase_id) throw new Error("Não foi possível registrar o resgate.");

      const { data: compra } = await supabase
        .from("shop_purchases")
        .select("*")
        .eq("id", resultado.purchase_id)
        .maybeSingle();

      const alreadyProcessed = resultado.already_processed === true;
      // Operacao repetida: a auditoria e a notificacao ja foram feitas na primeira vez.
      if (!alreadyProcessed) {
        await registrarEfeitosDaCompra(userId, rewardId, resultado.purchase_id, resultado.total_coins, quantity);
      }
      const purchase = (compra ?? {
        id: resultado.purchase_id,
        user_id: userId,
        reward_id: rewardId,
        quantity,
        total_coins: resultado.total_coins,
        status: "pending",
      }) as ShopPurchase;
      return { purchase, alreadyProcessed };
    }

    throw new Error(traduzErroDeCompra(erroRpc.message));
  },
  // Get rarity config
  getRarityConfig(rarity: RewardRarity) {
    const configs = {
      common: {
        label: "Comum",
        color: "bg-zinc-500",
        textColor: "text-zinc-500",
        borderColor: "border-zinc-500",
        bgGlow: "",
      },
      rare: {
        label: "Raro",
        color: "bg-blue-500",
        textColor: "text-blue-500",
        borderColor: "border-blue-500",
        bgGlow: "shadow-blue-500/20",
      },
      epic: {
        label: "Épico",
        color: "bg-purple-500",
        textColor: "text-purple-500",
        borderColor: "border-purple-500",
        bgGlow: "shadow-purple-500/30",
      },
      legendary: {
        label: "Lendário",
        color: "bg-warning/10",
        textColor: "text-warning-strong",
        borderColor: "border-warning/40",
        bgGlow: "shadow-glow-secondary",
      },
    };
    return configs[rarity];
  },

  // Get category config
  getCategoryConfig(category: RewardCategory) {
    const configs = {
      product: { label: "Produto", icon: "🎁" },
      benefit: { label: "Benefício", icon: "🌟" },
      experience: { label: "Experiência", icon: "🎯" },
    };
    return configs[category];
  },

  // ========== ADMIN FUNCTIONS ==========

  // Get all rewards (including inactive) - admin only
  async getAllRewardsAdmin(): Promise<ShopReward[]> {
    const { data, error } = await supabase
      .from("shop_rewards")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []) as ShopReward[];
  },

  // Create a new reward
  async createReward(
    reward: CreateRewardInput
  ): Promise<ShopReward> {
    const { data, error } = await supabase
      .from("shop_rewards")
      .insert(reward)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Não foi possível criar a recompensa.");
    return data as ShopReward;
  },

  // Update a reward
  async updateReward(
    id: string,
    updates: UpdateRewardInput
  ): Promise<ShopReward> {
    const { data, error } = await supabase
      .from("shop_rewards")
      .update(updates)
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Recompensa não encontrada.");
    return data as ShopReward;
  },

  // Delete a reward
  async deleteReward(id: string): Promise<void> {
    const { error } = await supabase
      .from("shop_rewards")
      .delete()
      .eq("id", id);

    if (error) throw error;
  },

  // Get all purchases (admin) with user profiles. O status filtra no banco: um
  // pendente antigo nao pode sumir atras das paginas mais novas.
    async getAllPurchasesAdmin({ status, inicio = 0, limite = 50 }: { status?: PurchaseStatus; inicio?: number; limite?: number } = {}): Promise<(ShopPurchase & { profile?: { display_name: string; email: string | null } })[]> {
    let consulta = supabase
      .from("shop_purchases")
        .select("id, user_id, reward_id, status, quantity, total_coins, notes, created_at, requires_dual_approval, first_approver_id, risk_level, risk_score, reward:shop_rewards(id, name, image_url, price_coins, category), profile:profiles(display_name)");
    if (status) consulta = consulta.eq("status", status);
    const { data, error } = await consulta
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(inicio, inicio + limite - 1);

    if (error) throw error;

      // E-mail nao esta mais no SELECT de `profiles` (LGPD): vem da RPC de gestao.
      const { data: directory } = await supabase.rpc("admin_profile_directory");
      const emailById = new Map((directory ?? []).map((entry) => [entry.id, entry.email]));

    return (data || []).map((p: unknown) => {
        const purchase = p as PurchaseQueryResult & { profile?: { display_name: string; email: string | null } };
        const email = emailById.get(purchase.user_id) ?? null;
      return {
        ...purchase,
        reward: purchase.reward as ShopReward,
          profile: purchase.profile ? { ...purchase.profile, email } : undefined,
      };
    });
  },

  /** Total de pedidos (ou de um status) contado no banco, sem trazer as linhas. */
  async countPurchasesAdmin(status?: PurchaseStatus): Promise<number> {
    let consulta = supabase.from("shop_purchases").select("id", { count: "exact", head: true });
    if (status) consulta = consulta.eq("status", status);
    const { count, error } = await consulta;

    if (error) throw error;
    return count ?? 0;
  },

  // ========== PROMOTIONS FUNCTIONS ==========

  // Get active promotions
  async getActivePromotions(): Promise<ShopPromotion[]> {
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from("shop_promotions")
      .select("*, reward:shop_rewards(*)")
      .eq("is_active", true)
      .lte("starts_at", now)
      .gt("ends_at", now)
      .order("ends_at", { ascending: true });

    if (error) throw error;
    return (data || []).map((p: unknown) => {
      const promo = p as PromotionQueryResult;
      return { ...promo, reward: promo.reward as ShopReward };
    }) as ShopPromotion[];
  },

  // Get all promotions (admin)
  async getAllPromotionsAdmin(): Promise<ShopPromotion[]> {
    const { data, error } = await supabase
      .from("shop_promotions")
      .select("*, reward:shop_rewards(*)")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []).map((p: unknown) => {
      const promo = p as PromotionQueryResult;
      return { ...promo, reward: promo.reward as ShopReward };
    }) as ShopPromotion[];
  },

  // Create promotion
  async createPromotion(
    promotion: CreatePromotionInput
  ): Promise<ShopPromotion> {
    const { data, error } = await supabase
      .from("shop_promotions")
      .insert(promotion)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Não foi possível criar a promoção.");
    return data as ShopPromotion;
  },

  // Update promotion
  async updatePromotion(
    id: string,
    updates: UpdatePromotionInput
  ): Promise<ShopPromotion> {
    const { data, error } = await supabase
      .from("shop_promotions")
      .update(updates)
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Promoção não encontrada.");
    return data as ShopPromotion;
  },

  // Delete promotion
  async deletePromotion(id: string): Promise<void> {
    const { error } = await supabase
      .from("shop_promotions")
      .delete()
      .eq("id", id);

    if (error) throw error;
  },

  // Calculate discounted price
  getDiscountedPrice(
    originalPrice: number,
    discountPercent: number | null,
    discountCoins: number | null
  ): number {
    // Mesma precedência do banco (IS NOT NULL): com 0 em moedas o percentual não
    // vale, e mostrar o desconto faria o resgate ser sempre recusado.
    if (discountCoins != null) {
      return Math.max(0, originalPrice - discountCoins);
    }
    if (discountPercent) {
      return Math.round(originalPrice * (1 - discountPercent / 100));
    }
    return originalPrice;
  },
};
