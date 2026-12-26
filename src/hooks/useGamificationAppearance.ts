import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "./useAuth";
import {
  gamificationAppearanceService,
  type BadgeInput,
  type ThemeInput,
  type TitleInput,
} from "@/services/gamificationAppearanceService";

const CHAVE = ["gamificacao-aparencia"];

/** Tudo que o admin cadastra de aparencia de jogo: temas, selos e titulos. */
export function useGamificationAppearance() {
  const queryClient = useQueryClient();

  const temas = useQuery({ queryKey: [...CHAVE, "temas"], queryFn: () => gamificationAppearanceService.listThemes() });
  const selos = useQuery({ queryKey: [...CHAVE, "selos"], queryFn: () => gamificationAppearanceService.listBadges() });
  const titulos = useQuery({ queryKey: [...CHAVE, "titulos"], queryFn: () => gamificationAppearanceService.listTitles() });

  const pessoas = useQuery({
    queryKey: [...CHAVE, "pessoas"],
    queryFn: () => gamificationAppearanceService.listPessoas(),
    staleTime: 5 * 60 * 1000,
  });
  const concedidos = useQuery({
    queryKey: [...CHAVE, "concedidos"],
    queryFn: () => gamificationAppearanceService.listAllUserTitles(),
  });

  const invalidar = () => queryClient.invalidateQueries({ queryKey: CHAVE });

  const salvarTema = useMutation({
    mutationFn: (input: ThemeInput & { id?: string }) => gamificationAppearanceService.saveTheme(input),
    onSuccess: (_, variavel) => {
      invalidar();
      toast.success(variavel.id ? "Tema atualizado" : "Tema criado");
    },
    onError: (error: Error) => toast.error("Não foi possível salvar o tema", { description: error.message }),
  });

  const excluirTema = useMutation({
    mutationFn: (id: string) => gamificationAppearanceService.removeTheme(id),
    onSuccess: () => {
      invalidar();
      toast.success("Tema excluído");
    },
    onError: (error: Error) => toast.error("Não foi possível excluir o tema", { description: error.message }),
  });

  const salvarSelo = useMutation({
    mutationFn: (input: BadgeInput & { id?: string }) => gamificationAppearanceService.saveBadge(input),
    onSuccess: (_, variavel) => {
      invalidar();
      toast.success(variavel.id ? "Selo atualizado" : "Selo criado");
    },
    onError: (error: Error) => toast.error("Não foi possível salvar o selo", { description: error.message }),
  });

  const excluirSelo = useMutation({
    mutationFn: (id: string) => gamificationAppearanceService.removeBadge(id),
    onSuccess: () => {
      invalidar();
      toast.success("Selo excluído");
    },
    onError: (error: Error) => toast.error("Não foi possível excluir o selo", { description: error.message }),
  });

  const salvarTitulo = useMutation({
    mutationFn: (input: TitleInput & { id?: string }) => gamificationAppearanceService.saveTitle(input),
    onSuccess: (_, variavel) => {
      invalidar();
      toast.success(variavel.id ? "Título atualizado" : "Título criado");
    },
    onError: (error: Error) => toast.error("Não foi possível salvar o título", { description: error.message }),
  });

  const excluirTitulo = useMutation({
    mutationFn: (id: string) => gamificationAppearanceService.removeTitle(id),
    onSuccess: () => {
      invalidar();
      toast.success("Título excluído");
    },
    onError: (error: Error) => toast.error("Não foi possível excluir o título", { description: error.message }),
  });

  const concederTitulo = useMutation({
    mutationFn: ({ userId, titleId }: { userId: string; titleId: string }) =>
      gamificationAppearanceService.grantTitle(userId, titleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...CHAVE, "meus-titulos"] });
      queryClient.invalidateQueries({ queryKey: [...CHAVE, "concedidos"] });
      toast.success("Título concedido");
    },
    onError: (error: Error) => toast.error("Não foi possível conceder o título", { description: error.message }),
  });

  const revogarTitulo = useMutation({
    mutationFn: (userTitleId: string) => gamificationAppearanceService.revokeTitle(userTitleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...CHAVE, "meus-titulos"] });
      queryClient.invalidateQueries({ queryKey: [...CHAVE, "concedidos"] });
      toast.success("Título revogado");
    },
    onError: (error: Error) => toast.error("Não foi possível revogar o título", { description: error.message }),
  });

  return {
    temas: temas.data ?? [],
    selos: selos.data ?? [],
    titulos: titulos.data ?? [],
    pessoas: pessoas.data ?? [],
    concedidos: concedidos.data ?? [],
    carregando: temas.isLoading || selos.isLoading || titulos.isLoading,
    carregandoConcedidos: concedidos.isLoading,
    erro: (temas.error ?? selos.error ?? titulos.error ?? concedidos.error) as Error | null,
    recarregar: () => invalidar(),
    salvarTema,
    excluirTema,
    salvarSelo,
    excluirSelo,
    salvarTitulo,
    excluirTitulo,
    concederTitulo,
    revogarTitulo,
  };
}

/** Titulos que a pessoa ja recebeu (a policy do banco limita ao proprio usuario). */
export function useMyTitles() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...CHAVE, "meus-titulos", user?.id],
    queryFn: () => gamificationAppearanceService.listMyTitles(user!.id),
    enabled: !!user?.id,
  });
}