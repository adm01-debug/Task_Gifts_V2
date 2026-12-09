import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { tratarStatusRealtime } from "@/lib/realtimeStatus";
import { activityCommentsService } from "@/services/activityCommentsService";
import { showErrorToast } from "@/lib/errorMessages";

export const activityCommentsKeys = {
  all: ["activity-comments"] as const,
  byActivity: (activityId: string) => [...activityCommentsKeys.all, activityId] as const,
  counts: (activityIds: string[]) => [...activityCommentsKeys.all, "counts", ...activityIds] as const,
};

export function useActivityComments(activityId: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: activityCommentsKeys.byActivity(activityId),
    queryFn: () => activityCommentsService.getCommentsByActivityId(activityId),
    enabled: !!activityId,
    staleTime: 30000,
  });

  // Real-time subscription for comments
  useEffect(() => {
    if (!activityId) return;

    let ativo = true;
    const channel = supabase
      .channel(`activity-comments-${activityId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "activity_comments",
          filter: `activity_id=eq.${activityId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: activityCommentsKeys.byActivity(activityId) });
        }
      )
      .subscribe(
        tratarStatusRealtime("activity-comments", () => {
          queryClient.invalidateQueries({ queryKey: activityCommentsKeys.byActivity(activityId) });
        }, () => ativo)
      );

    return () => {
      ativo = false;
      supabase.removeChannel(channel);
    };
  }, [activityId, queryClient]);

  return {
    comments: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useCommentsCounts(activityIds: string[]) {
  return useQuery({
    queryKey: activityCommentsKeys.counts(activityIds),
    queryFn: () => activityCommentsService.getCommentsCountByActivityIds(activityIds),
    enabled: activityIds.length > 0,
    staleTime: 30000,
  });
}

export function useAddComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ activityId, userId, content }: { activityId: string; userId: string; content: string }) =>
      activityCommentsService.addComment(activityId, userId, content),
    onError: (erro) => showErrorToast(erro, "adicionar comentário"),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: activityCommentsKeys.byActivity(variables.activityId) });
      queryClient.invalidateQueries({ queryKey: activityCommentsKeys.all });
    },
  });
}

export function useDeleteComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) => activityCommentsService.deleteComment(commentId),
    onError: (erro) => showErrorToast(erro, "excluir comentário"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: activityCommentsKeys.all });
    },
  });
}
