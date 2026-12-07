import { useBadgeNaoLidas } from "@/hooks/useBadgeNaoLidas";

/** Anexo A16: componente sem UI, so mantem o selo do app sincronizado. */
export function BadgeDeNotificacoes() {
  useBadgeNaoLidas();
  return null;
}
