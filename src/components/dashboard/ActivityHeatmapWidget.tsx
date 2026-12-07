import { ActivityHeatmap, useActivityHeatmapData } from "@/components/ActivityHeatmap";

/**
 * Etapa 126: a busca de um ano de `audit_logs` fica dentro do widget adiado.
 * Antes o hook rodava no topo de `DashboardRightColumn`, ou seja, todo dashboard
 * baixava o ano inteiro do usuário mesmo com o mapa abaixo da dobra.
 */
export function ActivityHeatmapWidget() {
  const activityData = useActivityHeatmapData();
  return <ActivityHeatmap data={activityData} />;
}
