import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  notificationTemplatesService,
  type NotificationTemplate,
  type NotificationTemplateUpdate,
} from "@/services/notificationTemplatesService";
import { getErrorMessage } from "@/lib/errorMessages";

export function useNotificationTemplates() {
  const queryClient = useQueryClient();

  const templatesQuery = useQuery({
    queryKey: ["notification-templates"],
    queryFn: () => notificationTemplatesService.list(),
  });

  const salvar = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: NotificationTemplateUpdate }) =>
      notificationTemplatesService.update(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-templates"] });
      toast.success("Modelo de notificação salvo");
    },
    onError: (error: Error) => {
      toast.error("Não foi possível salvar o modelo", { description: getErrorMessage(error) });
    },
  });

  const alternarAtivo = useMutation({
    mutationFn: (template: NotificationTemplate) =>
      notificationTemplatesService.update(template.id, { is_active: !template.is_active }),
    onSuccess: (atualizado) => {
      queryClient.invalidateQueries({ queryKey: ["notification-templates"] });
      toast.success(atualizado.is_active ? "Modelo reativado" : "Modelo desativado");
    },
    onError: (error: Error) => {
      toast.error("Não foi possível alterar o modelo", { description: getErrorMessage(error) });
    },
  });

  return {
    templates: templatesQuery.data ?? [],
    isLoading: templatesQuery.isLoading,
    error: templatesQuery.error as Error | null,
    recarregar: () => templatesQuery.refetch(),
    salvar,
    alternarAtivo,
  };
}
