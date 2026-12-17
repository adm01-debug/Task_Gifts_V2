// Preferência do usuário sobre quais categorias de notificação push de
// segurança ele quer receber. A UI (`SecurityNotificationsToggle`) grava
// aqui; `useSecurityPushNotifications` lê antes de notificar/mostrar toast
// para cada categoria — sem isso os 4 switches eram só decoração.
export const SECURITY_NOTIFICATION_PREFS_KEY = "security-notification-prefs";

export interface SecurityNotificationPrefs {
  securityAlerts: boolean;
  newDevices: boolean;
  blockedIPs: boolean;
  failedLogins: boolean;
}

export const DEFAULT_SECURITY_NOTIFICATION_PREFS: SecurityNotificationPrefs = {
  securityAlerts: true,
  newDevices: true,
  blockedIPs: true,
  failedLogins: true,
};

export function getSecurityNotificationPrefs(): SecurityNotificationPrefs {
  if (typeof localStorage === "undefined") return DEFAULT_SECURITY_NOTIFICATION_PREFS;
  const saved = localStorage.getItem(SECURITY_NOTIFICATION_PREFS_KEY);
  if (!saved) return DEFAULT_SECURITY_NOTIFICATION_PREFS;
  try {
    return { ...DEFAULT_SECURITY_NOTIFICATION_PREFS, ...JSON.parse(saved) };
  } catch {
    return DEFAULT_SECURITY_NOTIFICATION_PREFS;
  }
}
