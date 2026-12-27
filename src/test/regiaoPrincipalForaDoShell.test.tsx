import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { ComponentType } from "react";
import { describe, expect, it, vi } from "vitest";

/**
 * PLANO-200 etapas 34/80 e 127/134 (e PLANO-190 etapa 96): as telas que nao
 * passam pelo PageShell nao tinham <main id="main-content">, entao o "Ir para
 * conteudo principal" nao achava alvo e a troca de rota nao movia o foco.
 */

// Consultas que nunca respondem: cada tela fica no carregamento, sem precisar de
// massa de dados, e a regiao principal tem de existir ja nesse estado.
vi.mock("@/integrations/supabase/client", () => {
  const consulta: unknown = new Proxy(function () {}, {
    get: (_alvo, nome) =>
      nome === "then" ? () => new Promise(() => {}) : () => consulta,
  });
  return {
    supabase: {
      from: () => consulta,
      rpc: () => consulta,
      functions: { invoke: () => new Promise(() => {}) },
      auth: {
        getUser: () => new Promise(() => {}),
        getSession: () => new Promise(() => {}),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
        mfa: { listFactors: () => new Promise(() => {}), getAuthenticatorAssuranceLevel: () => new Promise(() => {}) },
      },
      channel: () => ({ on: () => ({ subscribe: () => ({ unsubscribe: () => {} }) }) }),
      removeChannel: () => {},
    },
  };
});
// Objetos estaveis: um `user` novo a cada render realimenta os efeitos das telas.
vi.mock("@/hooks/useAuth", () => {
  const sessao = { user: { id: "u1" }, profile: null, loading: false, isAdmin: false };
  return { useAuth: () => sessao };
});
vi.mock("@/hooks/useRBAC", () => {
  const papeis = {
    isAdmin: true, isManager: true, isLoading: false, roles: [], permissions: [],
    hasRole: () => true, hasAnyRole: () => true, hasPermission: () => true,
  };
  return { useRBAC: () => papeis };
});
vi.mock("@/hooks/useHaptics", () => {
  const haptics = { buttonPress: vi.fn(), trigger: vi.fn(), triggerHaptic: vi.fn() };
  return { ...haptics, useHapticFeedback: () => haptics, useHaptics: () => haptics };
});
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));

const TELAS = [
  "Auth", "ForgotPassword", "ResetPassword",
  "SalesCampaigns", "SalesCampaignDetail", "CampaignHistory", "CampaignTeamRanking", "CampaignTeamsDashboard",
  "SeasonalEventDetail", "SecurityDashboard", "ExecutiveDashboard",
  "WebhooksAdmin", "WebhooksExecutive", "WebhookSubscriptionNew", "WebhookSubscriptionDetail",
  "BurnRate", "ErrorBudget", "ReliabilitySLO", "IncidentMetrics", "Postmortems", "Runbook",
  "SecurityRunbook", "SecurityDigests", "ExecutiveMonthlyReport",
];

describe("uma regiao principal nas telas fora do PageShell", () => {
  it.each(TELAS)("%s tem exatamente um <main id=main-content> focavel", async (nome) => {
    const { default: Tela } = (await import(`../pages/${nome}.tsx`)) as { default: ComponentType };
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const { container, unmount } = render(
      <QueryClientProvider client={cliente}>
        <MemoryRouter>
          <Tela />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(container.querySelectorAll("main")).toHaveLength(1));
    const principal = container.querySelector("main")!;
    expect(principal.id).toBe("main-content");
    principal.focus();
    expect(document.activeElement).toBe(principal);

    unmount();
    cliente.clear();
  }, 30000);

  it("tela nova nao entra sem regiao principal", () => {
    const pasta = path.resolve(process.cwd(), "src/pages");
    // QuizAdmin ficou de fora: o arquivo estava em uso por outra PR.
    const pendentes = ["QuizAdmin.tsx"];
    const semRegiao = readdirSync(pasta)
      .filter((arquivo) => arquivo.endsWith(".tsx") && !pendentes.includes(arquivo))
      .filter(
        (arquivo) =>
          !/<PageShell[\s>]|<main[\s>]|comRegiaoPrincipal\(/.test(readFileSync(path.join(pasta, arquivo), "utf8")),
      );
    expect(semRegiao).toEqual([]);
  });
});
