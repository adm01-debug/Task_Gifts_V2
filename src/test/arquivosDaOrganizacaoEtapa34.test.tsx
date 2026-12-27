/**
 * Etapa 34: o favicon é um caminho em bucket privado (precisa assinar). O arquivo
 * substituído fica no bucket: `org_theme_history` ainda aponta para ele.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { OrganizationSettings } from "@/components/admin/OrganizationSettings";
import { ThemeInjector } from "@/components/theme/ThemeInjector";
import { organizationService } from "@/services/organizationService";

const banco = vi.hoisted(() => ({
  atual: null as Record<string, unknown> | null,
  salvo: null as Record<string, unknown> | null,
  apagar: vi.fn(async () => ({ error: null })),
  patch: null as Record<string, unknown> | null,
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = () => {
    let atualizando = false;
    const q: Record<string, unknown> = {
      maybeSingle: async () => ({ data: atualizando ? banco.salvo : banco.atual, error: null }),
      insert: async () => ({ error: null }),
      update: (patch: Record<string, unknown>) => { atualizando = true; banco.patch = patch; return q; },
    };
    q.select = () => q;
    q.eq = () => q;
    return q;
  };
  const bucket = {
    remove: banco.apagar,
    createSignedUrl: async (caminho: string) => ({ data: { signedUrl: `https://cdn/${caminho}?token=1` } }),
  };
  return { supabase: { from, storage: { from: () => bucket } } };
});

// Referência estável: o formulário se repreenche quando o objeto muda.
const org = vi.hoisted(() => ({
  id: "o1", name: "Promo", tagline: null, custom_domain: null,
  primary_color: "#1e293b", secondary_color: null, accent_color: null,
  logo_url: "o1/logo-1.png", favicon_url: "o1/favicon-1.png",
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useOrganization", () => ({
  useOrganization: () => ({ data: org }),
}));

beforeEach(() => {
  banco.apagar.mockClear();
  banco.patch = null;
  banco.atual = { id: "o1", logo_url: "o1/logo-1.png", favicon_url: "o1/favicon-1.png" };
  banco.salvo = { id: "o1" };
});

describe("favicon", () => {
  it("usa a URL assinada, não o caminho cru", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ThemeInjector />
      </QueryClientProvider>,
    );
    await waitFor(() =>
      expect(document.querySelector("link[rel~='icon']")?.getAttribute("href")).toBe("https://cdn/o1/favicon-1.png?token=1"),
    );
  });
});

describe("arquivo substituído", () => {
  it("continua no bucket depois da troca, porque o histórico aponta para ele", async () => {
    await organizationService.updateOrganization("o1", { logo_url: "o1/logo-2.png", favicon_url: null }, "u1");
    expect(banco.patch).toEqual({ logo_url: "o1/logo-2.png", favicon_url: null });
    expect(banco.apagar).not.toHaveBeenCalled();
  });
});

describe("tela de identidade", () => {
  it("formulário desatualizado não desfaz o logo trocado por outra pessoa", async () => {
    // A tela carregou com logo-1; outra pessoa já salvou logo-2.
    banco.atual = { id: "o1", logo_url: "o1/logo-2.png", favicon_url: "o1/favicon-1.png" };
    render(
      <QueryClientProvider client={new QueryClient()}>
        <OrganizationSettings />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Salvar identidade" }));

    await waitFor(() => expect(banco.patch).not.toBeNull());
    expect(banco.patch?.logo_url).toBeUndefined();
    expect(banco.patch?.favicon_url).toBeUndefined();
  });
});
