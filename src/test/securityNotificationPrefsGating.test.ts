import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";

/**
 * Os 4 switches de `SecurityNotificationsToggle` gravam em
 * `security-notification-prefs` no localStorage, mas `useSecurityPushNotifications`
 * assinava os 4 canais incondicionalmente — desligar um switch não tinha efeito
 * nenhum no push/toast. Este teste prova que cada categoria passa a respeitar
 * a preferência salva.
 */

type Handler = (payload: { new: Record<string, unknown> }) => void;

const { handlers, showNotification, toastWarning } = vi.hoisted(() => ({
  handlers: {} as Record<string, Handler>,
  showNotification: vi.fn(),
  toastWarning: vi.fn(),
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/usePushNotifications", () => ({
  usePushNotifications: () => ({
    isGranted: true,
    showNotification,
    requestPermission: vi.fn(),
  }),
}));
vi.mock("@/hooks/usePushDevice", () => ({ usePushDevices: () => ({ devices: [] }) }));
vi.mock("sonner", () => ({ toast: { warning: toastWarning } }));
vi.mock("@/lib/pushDevices", () => ({ buildNewDeviceMessage: () => "msg" }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel: (name: string) => ({
      on: (_event: string, _filter: unknown, handler: Handler) => {
        handlers[name] = handler;
        return { subscribe: () => ({}) };
      },
    }),
    removeChannel: vi.fn(),
  },
}));

import { useSecurityPushNotifications } from "@/hooks/useSecurityPushNotifications";
import { SECURITY_NOTIFICATION_PREFS_KEY } from "@/lib/securityNotificationPrefs";

beforeEach(() => {
  localStorage.clear();
  showNotification.mockClear();
  toastWarning.mockClear();
  for (const key of Object.keys(handlers)) delete handlers[key];
});

afterEach(() => cleanup());

describe("useSecurityPushNotifications respeita as preferências salvas", () => {
  it("por padrão (sem preferência salva) notifica todas as categorias", () => {
    renderHook(() => useSecurityPushNotifications());
    handlers["security-alerts-push"]({ new: { id: "a1", title: "Alerta", description: "x", severity: "high" } });
    handlers["blocked-ips-push"]({ new: { id: "b1", ip_address: "1.2.3.4", reason: "spam" } });
    expect(toastWarning).toHaveBeenCalledTimes(1);
    expect(showNotification).toHaveBeenCalledWith("🚫 IP Bloqueado", expect.anything());
  });

  it("não notifica alerta de segurança quando o usuário desligou essa categoria", () => {
    localStorage.setItem(
      SECURITY_NOTIFICATION_PREFS_KEY,
      JSON.stringify({ securityAlerts: false, newDevices: true, blockedIPs: true, failedLogins: true }),
    );
    renderHook(() => useSecurityPushNotifications());
    handlers["security-alerts-push"]({ new: { id: "a1", title: "Alerta", description: "x", severity: "high" } });
    expect(toastWarning).not.toHaveBeenCalled();
    expect(showNotification).not.toHaveBeenCalled();
  });

  it("não notifica IP bloqueado quando o usuário desligou essa categoria", () => {
    localStorage.setItem(
      SECURITY_NOTIFICATION_PREFS_KEY,
      JSON.stringify({ securityAlerts: true, newDevices: true, blockedIPs: false, failedLogins: true }),
    );
    renderHook(() => useSecurityPushNotifications());
    handlers["blocked-ips-push"]({ new: { id: "b1", ip_address: "1.2.3.4", reason: "spam" } });
    expect(showNotification).not.toHaveBeenCalled();
  });

  it("não notifica login falho quando o usuário desligou essa categoria", () => {
    localStorage.setItem(
      SECURITY_NOTIFICATION_PREFS_KEY,
      JSON.stringify({ securityAlerts: true, newDevices: true, blockedIPs: true, failedLogins: false }),
    );
    renderHook(() => useSecurityPushNotifications());
    handlers["login-attempts-push"]({ new: { id: "l1", email: "a@b.com", ip_address: "1.2.3.4", error_message: "senha errada" } });
    expect(showNotification).not.toHaveBeenCalled();
  });

  it("não notifica novo dispositivo quando o usuário desligou essa categoria", () => {
    localStorage.setItem(
      SECURITY_NOTIFICATION_PREFS_KEY,
      JSON.stringify({ securityAlerts: true, newDevices: false, blockedIPs: true, failedLogins: true }),
    );
    renderHook(() => useSecurityPushNotifications());
    handlers["device-alerts-push"]({ new: { id: "d1", user_id: "u1", device_id: "dev1", ip_address: "1.2.3.4" } });
    expect(showNotification).not.toHaveBeenCalled();
  });
});
