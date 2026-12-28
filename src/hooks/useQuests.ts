import { useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { questsService, type Quest, type QuestInsert, type QuestUpdate, type QuestStepInsert, type QuestStatus } from "@/services/questsService";
import { useAuth } from "./useAuth";
import { toast } from "sonner";
import { logger } from "@/services/loggingService";
import { showErrorToast } from "@/lib/errorMessages";

export const questKeys = {
  all: ["quests"] as const,
  lists: () => [...questKeys.all, "list"] as const,
  list: (status?: QuestStatus) => [...questKeys.lists(), { status }] as const,
  details: () => [...questKeys.all, "detail"] as const,
  detail: (id: string) => [...questKeys.details(), id] as const,
  byCreator: (creatorId: string) => [...questKeys.all, "creator", creatorId] as const,
  steps: (questId: string) => [...questKeys.all, "steps", questId] as const,
  assignments: (questId: string) => [...questKeys.all, "assignments", questId] as const,
  userAssignments: (userId: string) => [...questKeys.all, "userAssignments", userId] as const,
  stats: (questId: string) => [...questKeys.all, "stats", questId] as const,
};

// Queries
/** `opcoes.enabled` permite carregar so quando a busca global abrir (etapa 172). */
export function useQuests(status?: QuestStatus, opcoes?: { enabled?: boolean }) {
  return useQuery({
    queryKey: questKeys.list(status),
    queryFn: () => questsService.getAll(status),
    enabled: opcoes?.enabled ?? true,
  });
}

export function useQuest(id: string) {
  return useQuery({
    queryKey: questKeys.detail(id),
    queryFn: () => questsService.getById(id),
    enabled: !!id,
  });
}

export function useMyQuests() {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: questKeys.byCreator(user?.id ?? ""),
    queryFn: () => questsService.getByCreator(user!.id),
    enabled: !!user?.id,
  });
}

export function useQuestSteps(questId: string) {
  return useQuery({
    queryKey: questKeys.steps(questId),
    queryFn: () => questsService.getSteps(questId),
    enabled: !!questId,
  });
}

export function useQuestAssignments(questId: string) {
  return useQuery({
    queryKey: questKeys.assignments(questId),
    queryFn: () => questsService.getAssignments(questId),
    enabled: !!questId,
  });
}

export function useMyAssignments() {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: questKeys.userAssignments(user?.id ?? ""),
    queryFn: () => questsService.getUserAssignments(user!.id),
    enabled: !!user?.id,
  });
}

export function useQuestStats(questId: string) {
  return useQuery({
    queryKey: questKeys.stats(questId),
    queryFn: () => questsService.getQuestStats(questId),
    enabled: !!questId,
  });
}

// Mutations
export function useCreateQuest() {
  const queryClient = useQueryClient();
  // Etapa 164: a quest nasce num insert e as etapas em outro. Guardar o id ja
  // criado faz a segunda tentativa inserir so as etapas que faltaram, em vez de
  // publicar outra quest igual.
  const questCriadaRef = useRef<Quest | null>(null);

  return useMutation({
    mutationFn: async ({ 
      quest, 
      steps 
    }: { 
      quest: QuestInsert; 
      steps?: Omit<QuestStepInsert, "quest_id">[] 
    }) => {
      const createdQuest = questCriadaRef.current ?? await questsService.create(quest);
      questCriadaRef.current = createdQuest;
      
      if (steps && steps.length > 0) {
        const stepsWithQuestId = steps.map((step, index) => ({
          ...step,
          quest_id: createdQuest.id,
          order_index: index,
        }));
        try {
          await questsService.createSteps(stepsWithQuestId);
        } catch (erro) {
          // Sem etapas gravadas a quest nao serve a ninguem: desfaz para nao
          // deixar quest orfa visivel aos colaboradores.
          try {
            await questsService.deleteSteps(createdQuest.id);
            await questsService.delete(createdQuest.id);
            questCriadaRef.current = null;
          } catch (limpeza) {
            logger.apiError("Falha ao desfazer quest sem etapas", limpeza, "useCreateQuest");
          }
          throw erro;
        }
      }
      questCriadaRef.current = null;
      
      return createdQuest;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: questKeys.lists() });
      queryClient.invalidateQueries({ queryKey: questKeys.byCreator(data.created_by) });
    },
  });
}

export function useUpdateQuest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      id, 
      updates, 
      steps 
    }: { 
      id: string; 
      updates: QuestUpdate; 
      steps?: Omit<QuestStepInsert, "quest_id">[] 
    }) => {
      const updatedQuest = await questsService.update(id, updates);
      
      if (steps) {
        // Grava as etapas novas antes de apagar as antigas: se o insert falhar,
        // a quest (que pode estar ativa) nao fica sem nenhum passo.
        const antigas = await questsService.getSteps(id);
        if (steps.length > 0) {
          const stepsWithQuestId = steps.map((step, index) => ({
            ...step,
            quest_id: id,
            order_index: index,
          }));
          await questsService.createSteps(stepsWithQuestId);
        }
        await questsService.deleteStepsByIds(antigas.map((etapa) => etapa.id));
      }
      
      return updatedQuest;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(questKeys.detail(data.id), data);
      queryClient.invalidateQueries({ queryKey: questKeys.lists() });
      queryClient.invalidateQueries({ queryKey: questKeys.steps(data.id) });
    },
  });
}

export function useDeleteQuest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => questsService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: questKeys.all });
    },
  });
}

export function useArchiveQuest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => questsService.archive(id),
    onSuccess: (data) => {
      queryClient.setQueryData(questKeys.detail(data.id), data);
      queryClient.invalidateQueries({ queryKey: questKeys.all });
    },
  });
}

export function useActivateQuest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => questsService.activate(id),
    onSuccess: (data) => {
      queryClient.setQueryData(questKeys.detail(data.id), data);
      queryClient.invalidateQueries({ queryKey: questKeys.all });
    },
  });
}

export function useAssignQuest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ questId, userId }: { questId: string; userId: string }) =>
      questsService.assignQuest(questId, userId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: questKeys.assignments(data.quest_id) });
      queryClient.invalidateQueries({ queryKey: questKeys.userAssignments(data.user_id) });
      queryClient.invalidateQueries({ queryKey: questKeys.stats(data.quest_id) });
    },
    onError: (erro) => showErrorToast(erro, "atribuir missão"),
  });
}

export function useUpdateQuestProgress() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ assignmentId, currentStep }: { assignmentId: string; currentStep: number }) =>
      questsService.updateProgress(assignmentId, currentStep),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: questKeys.assignments(data.quest_id) });
      queryClient.invalidateQueries({ queryKey: questKeys.userAssignments(data.user_id) });
    },
  });
}

export function useCompleteQuest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (assignmentId: string) => questsService.completeQuest(assignmentId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: questKeys.assignments(data.assignment.quest_id) });
      queryClient.invalidateQueries({ queryKey: questKeys.userAssignments(data.assignment.user_id) });
      queryClient.invalidateQueries({ queryKey: questKeys.stats(data.assignment.quest_id) });
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
      queryClient.invalidateQueries({ queryKey: ['combo'] });
      
      if (data.quest && data.comboResult) {
        const comboText = data.comboResult.bonusXp > 0 
          ? ` (${data.comboResult.finalXp - data.comboResult.bonusXp} + ${data.comboResult.bonusXp} combo ${data.comboResult.multiplier}x)`
          : '';
        
        toast.success(`🎉 Missão completada! +${data.comboResult.finalXp} XP${comboText}`, {
          duration: 5000,
        });
      }
    },
  });
}
