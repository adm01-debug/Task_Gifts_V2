import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/services/loggingService";
import { useAuth } from "./useAuth";
import { profileKeys } from "./useProfiles";

/**
 * Etapa 177: o tour de onboarding concluido fica no servidor, nao so' no
 * localStorage. Sem isso quem viu o tour no celular via de novo no notebook, e
 * cada navegador novo repetia o onboarding.
 *
 * `profiles.tour_completed` guarda UMA data (a primeira conclusao); os tours
 * individuais continuam no localStorage por usuario para o caso de existir
 * mais de um tour.
 */

export interface TourNoPerfil {
  tour_completed?: string | null;
}

const chave = ["profiles", "tour-completed"] as const;

export function useTourConcluidoNoServidor() {
  const { user } = useAuth();
  const id = user?.id ?? "";

  const consulta = useQuery({
    queryKey: [...chave, id],
    enabled: !!id,
    staleTime: 5 * 60_000,
    // A coluna pode nao existir em ambientes mais antigos: erro vira "nao
    // concluido" em vez de quebrar o app.
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("tour_completed")
        .eq("id", id)
        .maybeSingle();
      if (error) {
        logger.apiError("tourCompleted", error, "useTourNoServidor");
        return null;
      }
      return (data as TourNoPerfil | null)?.tour_completed ?? null;
    },
  });

  const queryClient = useQueryClient();
  const marcar = useMutation({
    mutationFn: async () => {
      // A coluna nasce em migration e ainda nao esta nos tipos gerados; o
      // cast fica isolado aqui em vez de relaxar o tipo de `profiles`.
      const { error } = await supabase
        .from("profiles")
        .update({ tour_completed: new Date().toISOString() } as never)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...chave, id] });
      queryClient.invalidateQueries({ queryKey: profileKeys.detail(id) });
    },
    onError: (erro) => logger.apiError("marcarTourCompleted", erro, "useTourNoServidor"),
  });

  return { concluidoNoServidor: !!consulta.data, carregado: consulta.isFetched, marcarNoServidor: marcar.mutate };
}
