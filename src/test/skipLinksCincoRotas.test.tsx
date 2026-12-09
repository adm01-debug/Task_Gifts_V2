import { render, waitFor, fireEvent } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { SkipLinks } from "@/components/accessibility";
import Shop from "@/pages/Shop";
import LearningTrails from "@/pages/LearningTrails";
import SocialFeed from "@/pages/SocialFeed";
import Attendance from "@/pages/Attendance";
import Profile from "@/pages/Profile";

/**
 * Etapa 189 (aceite): em /loja, /trails, /feed, /ponto e /profile o Enter no
 * skip link leva o foco para dentro do #main-content do PageShell.
 */

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

const consultaVazia = {
  select: () => consultaVazia,
  eq: () => consultaVazia,
  neq: () => consultaVazia,
  in: () => consultaVazia,
  order: () => consultaVazia,
  limit: () => consultaVazia,
  range: () => consultaVazia,
  single: () => consultaVazia,
  maybeSingle: () => consultaVazia,
  insert: () => consultaVazia,
  upsert: () => consultaVazia,
  update: () => consultaVazia,
  delete: () => consultaVazia,
  then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok),
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => consultaVazia,
    rpc: () => consultaVazia,
    auth: {
      getUser: () => Promise.resolve({ data: { user: { id: "u1" } }, error: null }),
      getSession: () => Promise.resolve({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
    },
    channel: () => ({ on: () => ({ subscribe: () => ({ unsubscribe: vi.fn() }) }) }),
    removeChannel: vi.fn(),
  },
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false, isAdmin: false }),
}));
vi.mock("@/hooks/useHaptics", () => {
  const haptics = { buttonPress: vi.fn(), trigger: vi.fn(), triggerHaptic: vi.fn() };
  return { ...haptics, useHapticFeedback: () => haptics, useHaptics: () => haptics };
});
vi.mock("@/hooks/useSoundFeedback", () => ({ useSoundFeedback: () => ({ playSound: vi.fn() }) }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false, useIsMobileLayout: () => false }));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
// O Perfil nao monta o SoundSettingsProvider no teste; o cartao fica de fora.
vi.mock("@/components/SoundSettingsCard", () => ({ SoundSettingsCard: () => null }));
vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ isAdmin: false, isManager: false, roles: [], permissions: [], hasRole: () => false, hasAnyRole: () => false, hasAllRoles: () => false, hasPermission: () => false, hasAnyPermission: () => false, hasAllPermissions: () => false, hasMinLevel: () => false, canAccess: () => false }) }));

const rotas: { caminho: string; elemento: () => ReactElement }[] = [
  { caminho: "/loja", elemento: () => <Shop /> },
  { caminho: "/trails", elemento: () => <LearningTrails /> },
  { caminho: "/feed", elemento: () => <SocialFeed /> },
  { caminho: "/ponto", elemento: () => <Attendance /> },
  { caminho: "/profile", elemento: () => <Profile /> },
];

describe("skip link leva ao conteudo nas 5 rotas do aceite", () => {
  it.each(rotas)("$caminho: Enter em 'conteúdo principal' foca o main", async ({ caminho, elemento }) => {
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const roteador = createMemoryRouter([{ path: caminho, element: elemento() }], {
      initialEntries: [caminho],
    });
    render(
      <QueryClientProvider client={cliente}>
        <SkipLinks />
        <RouterProvider router={roteador} />
      </QueryClientProvider>,
    );

    const link = document.querySelector<HTMLAnchorElement>('a[href="#main-content"]');
    expect(link).not.toBeNull();
    fireEvent.click(link!);

    await waitFor(() => {
      const principal = document.getElementById("main-content");
      expect(principal).not.toBeNull();
      expect(document.activeElement).toBe(principal);
    });
    cliente.clear();
  }, 20000);
});
