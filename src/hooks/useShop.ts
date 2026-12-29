import { keepPreviousData, useInfiniteQuery, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { profileKeys } from "./useProfiles";
import type { Profile } from "@/services/profilesService";
import {
  shopService,
  type PurchaseStatus,
  type RewardCategory,
  type ShopPurchase,
  type ShopReward,
  type ShopPromotion,
  type CreateRewardInput,
  type CreatePromotionInput,
  type UpdatePromotionInput,
} from "@/services/shopService";
import { useAuth } from "./useAuth";
import { toast } from "sonner";
import { getErrorMessage, showErrorToast } from "@/lib/errorMessages";

export const shopKeys = {
  all: ["shop"] as const,
  rewards: () => [...shopKeys.all, "rewards"] as const,
  rewardsByCategory: (category: RewardCategory) =>
    [...shopKeys.rewards(), category] as const,
  purchases: (userId: string) => [...shopKeys.all, "purchases", userId] as const,
  adminRewards: () => [...shopKeys.all, "admin", "rewards"] as const,
  adminPurchases: () => [...shopKeys.all, "admin", "purchases"] as const,
};

export function useShopRewards(opcoes?: { enabled?: boolean }) {
  return useQuery({
    queryKey: shopKeys.rewards(),
    queryFn: () => shopService.getRewards(),
    enabled: opcoes?.enabled ?? true,
    // Etapa 167: estoque muda quando outra pessoa (ou outra aba) resgata.
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function useShopRewardsByCategory(category: RewardCategory) {
  return useQuery({
    queryKey: shopKeys.rewardsByCategory(category),
    queryFn: () => shopService.getRewardsByCategory(category),
    staleTime: 60000,
  });
}

export const PEDIDOS_POR_PAGINA = 50;

/** A proxima pagina comeca onde as anteriores pararam; pagina incompleta encerra. */
const proximoInicio = (ultima: unknown[], paginas: unknown[][]) =>
  ultima.length === PEDIDOS_POR_PAGINA ? paginas.reduce((n, p) => n + p.length, 0) : undefined;

/** Um pedido novo entre duas paginas desloca o range: a linha da borda viria duas vezes. */
const juntarPaginas = <T extends { id: string }>(dados: { pages: T[][] }): T[] => [
  ...new Map(dados.pages.flat().map((p) => [p.id, p])).values(),
];

export function useUserPurchases() {
  const { user } = useAuth();

  return useInfiniteQuery({
    queryKey: shopKeys.purchases(user?.id ?? ""),
    queryFn: ({ pageParam }) => shopService.getUserPurchases(user!.id, pageParam, PEDIDOS_POR_PAGINA),
    initialPageParam: 0,
    getNextPageParam: proximoInicio,
    select: juntarPaginas<ShopPurchase>,
    enabled: !!user,
    staleTime: 30000,
  });
}

type ResgateEmAndamento = {
  rewardId: string;
  quantity: number;
  precoUnitario: number;
  saldoAntes: number;
  estoqueAntes: number | null;
};

export function usePurchaseReward(opcoes: { onVerResgates?: () => void } = {}) {
  const { onVerResgates } = opcoes;
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const definirEstoque = (rewardId: string, stock: number) =>
    queryClient.setQueryData<ShopReward[]>(shopKeys.rewards(), (lista) =>
      lista?.map((r) => (r.id === rewardId ? { ...r, stock } : r)),
    );

  return useMutation({
    mutationKey: ["shop", "resgate"],
    // `precoUnitario` e' o preco em tela (com promocao) e so' serve ao cache.
    // `totalExibido` so' serve para o banco recusar cobranca acima do mostrado:
    // quem decide o preco e' o servidor.
    mutationFn: ({ rewardId, quantity = 1, requestId, totalExibido }: {
      rewardId: string;
      quantity?: number;
      requestId?: string;
      totalExibido?: number;
      precoUnitario?: number;
    }) => shopService.purchaseReward(user!.id, rewardId, quantity, requestId, totalExibido),
    // Saldo e estoque caem na hora: com a API lenta (2 s) a tela nao fica parada.
    // O servidor continua sendo a fonte da verdade (sucesso e erro invalidam).
    onMutate: async ({ rewardId, quantity = 1, precoUnitario: precoEmTela }) => {
      const chavePerfil = profileKeys.detail(user!.id);
      await Promise.all([
        queryClient.cancelQueries({ queryKey: chavePerfil }),
        queryClient.cancelQueries({ queryKey: shopKeys.rewards(), exact: true }),
      ]);
      const perfil = queryClient.getQueryData<Profile>(chavePerfil);
      const recompensa = queryClient
        .getQueryData<ShopReward[]>(shopKeys.rewards())
        ?.find((r) => r.id === rewardId);
      const precoUnitario = precoEmTela ?? recompensa?.price_coins ?? 0;
      const estoqueAntes = recompensa?.stock ?? null;
      if (perfil && typeof perfil.coins === "number") {
        queryClient.setQueryData<Profile>(chavePerfil, { ...perfil, coins: perfil.coins - precoUnitario * quantity });
      }
      if (estoqueAntes !== null) definirEstoque(rewardId, Math.max(0, estoqueAntes - quantity));
      return { rewardId, quantity, precoUnitario, saldoAntes: perfil?.coins ?? 0, estoqueAntes } satisfies ResgateEmAndamento;
    },
    onSuccess: ({ purchase, alreadyProcessed }, _variaveis, contexto) => {
      queryClient.invalidateQueries({ queryKey: shopKeys.all });
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      // Repeticao da mesma operacao: a compra ja existia, nada foi cobrado de novo.
      if (alreadyProcessed) {
        toast.info("Este resgate ja foi registrado. Nenhuma moeda a mais foi debitada.");
        return;
      }
      // Etapa 115: o aviso diz o que mudou (item, saldo) e qual o proximo passo.
      // Saldo = o que havia antes do resgate menos o valor cobrado no servidor.
      const saldo = Math.max(
        0,
        (contexto?.saldoAntes ?? purchase.total_coins) - purchase.total_coins
      ).toLocaleString("pt-BR");
      const nomeItem = purchase.reward?.name ?? "Recompensa";
      const proximoPasso =
        purchase.status === "pending"
          ? "Aguardando aprovação do gestor."
          : "Separe o item na entrega.";
      toast.success(`${nomeItem} resgatado`, {
        description: `Saldo: ${saldo} moedas. ${proximoPasso}`,
        duration: 8000,
        // Ir para o histórico é papel da tela: o hook não depende de rota.
        action: { label: "Ver meus resgates", onClick: () => onVerResgates?.() },
      });
    },
    onError: (error: Error, _variaveis, contexto) => {
      // Devolve o saldo debitado na hora e diz que ele voltou, para a pessoa nao
      // ficar em duvida sobre quanto tem.
      if (contexto && contexto.estoqueAntes !== null) {
        definirEstoque(contexto.rewardId, contexto.estoqueAntes);
      }
      if (contexto && user) {
        const chavePerfil = profileKeys.detail(user.id);
        const perfil = queryClient.getQueryData<Profile>(chavePerfil);
        if (perfil) {
          queryClient.setQueryData<Profile>(chavePerfil, {
            ...perfil,
            coins: perfil.coins + contexto.precoUnitario * contexto.quantity,
          });
        }
      }
      // Preco e estoque vem do servidor: o saldo/promocao em tela pode ter mudado.
      queryClient.invalidateQueries({ queryKey: shopKeys.all });
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      const motivo = error.message || "Erro ao resgatar recompensa";
      console.error("[useShop] resgate falhou", error);
      // Etapa 167: o RPC so diz "coins insuficientes". Se o saldo baixou em outra
      // aba, o numero em tela esta velho; o fetch do perfil ja foi refeito acima.
      // "Estoque insuficiente" tambem tem "insuficiente": testar a frase inteira.
      const faltamMoedas = /(moedas|coins) insuficientes/i.test(motivo);
      const semEstoque = /estoque|esgotad/i.test(motivo);
      // O recado que explica a recusa (preco mudou, por exemplo) vai como descricao.
      const explicacao = getErrorMessage(error);
      toast.error(
        faltamMoedas
          ? "Saldo insuficiente — seu saldo foi atualizado. Confira o valor na tela."
          : semEstoque
            ? "Item esgotado — suas moedas foram devolvidas."
            : "Resgate não concluído — suas moedas foram devolvidas. Tente de novo em instantes.",
        {
          description: semEstoque ? "O item aparece como esgotado na loja." : explicacao,
        },
      );
    },
  });
}

// ========== ADMIN HOOKS ==========

export function useAdminRewards() {
  return useQuery({
    queryKey: shopKeys.adminRewards(),
    queryFn: () => shopService.getAllRewardsAdmin(),
    staleTime: 30000,
  });
}

export function useAdminPurchases(status?: PurchaseStatus) {
  return useInfiniteQuery({
    queryKey: [...shopKeys.adminPurchases(), status ?? "todos"],
    queryFn: ({ pageParam }) =>
      shopService.getAllPurchasesAdmin({ status, inicio: pageParam, limite: PEDIDOS_POR_PAGINA }),
    initialPageParam: 0,
    getNextPageParam: proximoInicio,
    select: juntarPaginas<Awaited<ReturnType<typeof shopService.getAllPurchasesAdmin>>[number]>,
    placeholderData: keepPreviousData,
    staleTime: 30000,
  });
}

/** Totais do painel: contados no banco, nao no que ja foi carregado. */
export function useAdminPurchaseCounts() {
  return useQuery({
    queryKey: [...shopKeys.adminPurchases(), "contagem"],
    queryFn: async () => {
      const [total, pendentes] = await Promise.all([
        shopService.countPurchasesAdmin(),
        shopService.countPurchasesAdmin("pending"),
      ]);
      return { total, pendentes };
    },
    staleTime: 30000,
  });
}

export function useCreateReward() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (reward: CreateRewardInput) =>
      shopService.createReward(reward),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shopKeys.all });
      toast.success("Recompensa criada com sucesso!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "criar recompensa");
    },
  });
}

export function useUpdateReward() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Omit<ShopReward, "id" | "created_at">> }) =>
      shopService.updateReward(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shopKeys.all });
      toast.success("Recompensa atualizada!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "atualizar recompensa");
    },
  });
}

export function useDeleteReward() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => shopService.deleteReward(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shopKeys.all });
      toast.success("Recompensa removida!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "remover recompensa");
    },
  });
}

// ========== PROMOTIONS HOOKS ==========

export function useActivePromotions() {
  return useQuery({
    queryKey: [...shopKeys.all, "promotions", "active"],
    queryFn: () => shopService.getActivePromotions(),
    staleTime: 30000,
    refetchInterval: 60000, // Refresh every minute for countdown accuracy
  });
}

export function useAdminPromotions() {
  return useQuery({
    queryKey: [...shopKeys.all, "promotions", "admin"],
    queryFn: () => shopService.getAllPromotionsAdmin(),
    staleTime: 30000,
  });
}

export function useCreatePromotion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (promotion: CreatePromotionInput) =>
      shopService.createPromotion(promotion),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shopKeys.all });
      toast.success("Promoção criada com sucesso!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "criar promoção");
    },
  });
}

export function useUpdatePromotion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: UpdatePromotionInput }) =>
      shopService.updatePromotion(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shopKeys.all });
      toast.success("Promoção atualizada!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "atualizar promoção");
    },
  });
}

export function useDeletePromotion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => shopService.deletePromotion(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shopKeys.all });
      toast.success("Promoção removida!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "remover promoção");
    },
  });
}
