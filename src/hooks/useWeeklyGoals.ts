import { useQuery } from "@tanstack/react-query";
import { Target, BookOpen, Users, Flame } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";
import type { WeeklyGoal } from "@/components/ui/weekly-goals-tracker";

interface MetaDaSemana {
  id: string;
  title: string;
  description: string | null;
  target: number;
  current: number;
  unit: string;
  category: string;
  xp_reward: number;
}

const ICONES: Record<string, React.ElementType> = {
  xp: Target,
  quests: BookOpen,
  social: Users,
  attendance: Flame,
};

export function diasRestantesDaSemana(): number {
  // Semana do produto comeca na segunda; domingo fecha o ciclo com 1 dia restante.
  const dia = new Date().getDay();
  return dia === 0 ? 1 : 8 - dia;
}

/**
 * Metas da semana com progresso calculado no servidor (`get_weekly_goals`).
 * Nada aqui depende de valor enviado pelo cliente.
 */
export function useWeeklyGoals() {
  const { user } = useAuth();

  const goalsQuery = useQuery({
    queryKey: ["weekly-goals", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<WeeklyGoal[]> => {
      const { data, error } = await supabase.rpc("get_weekly_goals");
      if (error) throw error;

      return ((data ?? []) as unknown as MetaDaSemana[]).map((meta) => ({
        id: meta.id,
        title: meta.title,
        description: meta.description ?? undefined,
        target: meta.target,
        current: meta.current,
        unit: meta.unit,
        category: meta.category as WeeklyGoal["category"],
        xpReward: meta.xp_reward,
        icon: ICONES[meta.category] ?? Target,
      }));
    },
  });

  return {
    goals: goalsQuery.data ?? [],
    isLoading: goalsQuery.isLoading,
    isError: goalsQuery.isError,
    retry: goalsQuery.refetch,
    daysRemaining: diasRestantesDaSemana(),
  };
}