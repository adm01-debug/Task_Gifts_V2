import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { developmentPlanService, DevelopmentPlan, DevelopmentPlanAction } from "@/services/developmentPlanService";
import { useAuth } from "./useAuth";
import { toast } from "sonner";
import { showErrorToast } from "@/lib/errorMessages";

export function useDevelopmentPlans(userId?: string, status?: string) {
  return useQuery({
    queryKey: ["development-plans", userId, status],
    queryFn: () => developmentPlanService.getPlans(userId, status),
  });
}

export function useDevelopmentPlan(planId: string) {
  return useQuery({
    queryKey: ["development-plans", planId],
    queryFn: () => developmentPlanService.getPlan(planId),
    enabled: !!planId,
  });
}

export function useMyDevelopmentPlans() {
  const { user } = useAuth();
  return useDevelopmentPlans(user?.id);
}

export function useCreateDevelopmentPlan() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (plan: Omit<Parameters<typeof developmentPlanService.createPlan>[0], "created_by">) =>
      developmentPlanService.createPlan({
        ...plan,
        created_by: user!.id,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["development-plans"] });
      toast.success("Plano de desenvolvimento criado!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "criar plano");
    },
  });
}

export function useUpdateDevelopmentPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...updates }: Partial<DevelopmentPlan> & { id: string }) =>
      developmentPlanService.updatePlan(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["development-plans"] });
      toast.success("Plano atualizado!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "atualizar");
    },
  });
}

export function useDeleteDevelopmentPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => developmentPlanService.deletePlan(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["development-plans"] });
      toast.success("Plano removido!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "remover");
    },
  });
}

export function useCreatePlanAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: developmentPlanService.createAction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["development-plans"] });
      toast.success("Ação adicionada!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "criar ação");
    },
  });
}

export function useUpdatePlanAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...updates }: Partial<DevelopmentPlanAction> & { id: string }) =>
      developmentPlanService.updateAction(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["development-plans"] });
      toast.success("Ação atualizada!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "atualizar");
    },
  });
}

export function useDeletePlanAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => developmentPlanService.deleteAction(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["development-plans"] });
      toast.success("Ação removida!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "remover");
    },
  });
}

export function useCatalogoDeCompetencias(departmentId?: string) {
  return useQuery({
    queryKey: ["competencies", departmentId],
    queryFn: () => developmentPlanService.getCompetencies(departmentId),
  });
}

export function useCreateCompetency() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: developmentPlanService.createCompetency,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["competencies"] });
      toast.success("Competência criada!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "criar");
    },
  });
}

export function useCompetenciesForAdmin() {
  return useQuery({
    queryKey: ["competencies", "admin"],
    queryFn: () => developmentPlanService.getCompetenciesForAdmin(),
  });
}

export function useUpdateCompetency() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      updates,
    }: {
      id: string;
      updates: Parameters<typeof developmentPlanService.updateCompetency>[1];
    }) => developmentPlanService.updateCompetency(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["competencies"] });
      toast.success("Competência atualizada!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "atualizar");
    },
  });
}

export function useDeleteCompetency() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: developmentPlanService.deleteCompetency,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["competencies"] });
      toast.success("Competência removida!");
    },
    onError: (error: Error) => {
      showErrorToast(error, "remover");
    },
  });
}
