import { useEffect, useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { invokeEdgeSafe } from "@/lib/requestId";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { logger } from "@/services/loggingService";

interface CompetencyAlert {
  userId: string;
  gaps: string[];
  notificationsCreated: number;
}

interface CompetencyAlertResponse {
  success: boolean;
  analyzed: number;
  results: CompetencyAlert[];
}

export function useCompetencyAlerts() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const triggerAnalysis = useMutation({
    mutationFn: async (userId?: string) => {
      const { data, error, requestId } = await invokeEdgeSafe<CompetencyAlertResponse>(
        'competency-alerts',
        { body: { userId: userId || user?.id } }
      );

      if (error) throw new Error(`${error.message} (requestId=${requestId})`);
      return data;
    },
    onSuccess: (data) => {
      if (data?.results?.[0]?.notificationsCreated && data.results[0].notificationsCreated > 0) {
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
      }
    },
    onError: (error: Error) => {
      logger.apiError("Competency alerts error", error, "useCompetencyAlerts");
    },
  });

  // Auto-trigger analysis when user logs in (once per session)
  useEffect(() => {
    if (!user?.id) return;

    const sessionKey = `competency_analysis_${user.id}`;
    let lastAnalysis: string | null = null;
    try {
      lastAnalysis = sessionStorage.getItem(sessionKey);
    } catch {
      // storage bloqueado: sem marca de sessao, analisa mesmo assim
    }
    const now = Date.now();

    // Only trigger once per session (or after 4 hours)
    if (!lastAnalysis || now - parseInt(lastAnalysis) > 4 * 60 * 60 * 1000) {
      // Delay to not block initial load
      const timeout = setTimeout(() => {
        triggerAnalysis.mutate(user.id);
        try {
          sessionStorage.setItem(sessionKey, now.toString());
        } catch {
          // nada a guardar
        }
      }, 5000);

      return () => clearTimeout(timeout);
    }
  }, [user?.id]);

  return {
    triggerAnalysis: useCallback((userId?: string) => triggerAnalysis.mutate(userId), []),
    isAnalyzing: triggerAnalysis.isPending,
  };
}

/**
 * Analisa todos os colaboradores e avisa quem tem gap. A edge exige papel admin e
 * manda no máximo um aviso de gap por pessoa por dia.
 */
export function useEnviarAlertasDeCompetencia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error, requestId } = await invokeEdgeSafe<CompetencyAlertResponse>(
        'competency-alerts',
        { body: { checkAllUsers: true } }
      );

      if (error) throw new Error(`${error.message} (requestId=${requestId})`);
      if (!data) throw new Error(`Resposta vazia (requestId=${requestId})`);
      return data;
    },
    onSuccess: (data) => {
      const enviados = data.results.reduce((acc, r) => acc + r.notificationsCreated, 0);
      if (enviados === 0) {
        toast.info('Nenhum alerta novo: ninguém com gap ou todos já avisados hoje.');
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success(enviados === 1 ? '1 alerta de competência enviado' : `${enviados} alertas de competência enviados`);
    },
    onError: (error: Error) => {
      logger.apiError("Batch competency alerts error", error, "useEnviarAlertasDeCompetencia");
      toast.error('Erro ao enviar os alertas de competência');
    },
  });
}
