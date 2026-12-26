import { WeeklyGoalsTracker } from "@/components/ui/weekly-goals-tracker";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import { useWeeklyGoals } from "@/hooks/useWeeklyGoals";

/**
 * Metas da semana na Home: o progresso vem do servidor (`get_weekly_goals`),
 * nao de valor digitado no navegador.
 */
export function WeeklyGoalsWidget() {
  const { goals, daysRemaining, isLoading, isError, retry } = useWeeklyGoals();

  return (
    <SectionErrorBoundary sectionName="Metas da Semana">
      <WeeklyGoalsTracker
        goals={goals}
        daysRemaining={daysRemaining}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => retry()}
      />
    </SectionErrorBoundary>
  );
}