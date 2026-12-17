import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { geoBlockingService, UpdateGeoSettingsInput } from "@/services/geoBlockingService";
import { toast } from "sonner";

export function useGeoBlocking() {
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ['geo-settings'],
    queryFn: () => geoBlockingService.getSettings(),
  });

  const countriesQuery = useQuery({
    queryKey: ['geo-allowed-countries'],
    queryFn: () => geoBlockingService.listCountries(),
  });

  const accessLogsQuery = useQuery({
    queryKey: ['geo-access-logs'],
    queryFn: () => geoBlockingService.getAccessLogs(50),
  });

  const updateSettingsMutation = useMutation({
    mutationFn: (input: UpdateGeoSettingsInput) => geoBlockingService.updateSettings(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['geo-settings'] });
      toast.success('Configuração de geobloqueio salva');
    },
    onError: () => {
      toast.error('Erro ao salvar a configuração de geobloqueio');
    },
  });

  const addCountryMutation = useMutation({
    mutationFn: ({ code, name }: { code: string; name: string }) =>
      geoBlockingService.addCountry(code, name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['geo-allowed-countries'] });
      toast.success('País liberado');
    },
    onError: (error: Error) => {
      if (error.message.includes('duplicate')) {
        toast.error('Este país já está na lista');
      } else {
        toast.error('Erro ao liberar o país');
      }
    },
  });

  const toggleCountryMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      geoBlockingService.toggleCountry(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['geo-allowed-countries'] });
    },
    onError: () => {
      toast.error('Erro ao alterar o país');
    },
  });

  const deleteCountryMutation = useMutation({
    mutationFn: (id: string) => geoBlockingService.deleteCountry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['geo-allowed-countries'] });
      toast.success('País removido da lista');
    },
    onError: () => {
      toast.error('Erro ao remover o país');
    },
  });

  return {
    settings: settingsQuery.data ?? null,
    countries: countriesQuery.data || [],
    accessLogs: accessLogsQuery.data || [],
    isLoading: settingsQuery.isLoading || countriesQuery.isLoading,
    settingsError: settingsQuery.isError,
    countriesError: countriesQuery.isError,
    logsError: accessLogsQuery.isError,
    updateSettings: updateSettingsMutation.mutateAsync,
    isSavingSettings: updateSettingsMutation.isPending,
    addCountry: addCountryMutation.mutateAsync,
    isAddingCountry: addCountryMutation.isPending,
    toggleCountry: toggleCountryMutation.mutateAsync,
    deleteCountry: deleteCountryMutation.mutateAsync,
    refetch: () => {
      settingsQuery.refetch();
      countriesQuery.refetch();
      accessLogsQuery.refetch();
    },
  };
}
