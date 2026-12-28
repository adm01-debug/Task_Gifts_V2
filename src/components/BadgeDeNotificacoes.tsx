import "@/lib/assinaturaUnicaDeNotificacoes";
import { useBadgeNaoLidas } from "@/hooks/useBadgeNaoLidas";
import { useNotifications } from "@/hooks/useNotifications";

/**
 * Anexo A16: componente sem UI, mantem o selo do app sincronizado. Fica montado
 * em toda tela e antes dos demais consumidores, entao e ele quem detem a
 * assinatura de tempo real (ver assinaturaUnicaDeNotificacoes).
 */
export function BadgeDeNotificacoes() {
  useNotifications();
  useBadgeNaoLidas();
  return null;
}
