/**
 * Etapa 34: o favicon é um caminho em bucket privado (precisa assinar) e a troca
 * de logo/favicon não pode deixar o arquivo anterior órfão.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeInjector } from "@/components/theme/ThemeInjector";
import { organizationService } from "@/services/organizationService";

const banco = vi.hoisted(() => ({
  atual: null as Record<string, unknown> | null,
  salvo: null as Record<string, unknown> | null,
  apagar: vi.fn(async () => ({ error: null })),
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = () => {
    let atualizando = false;
    const q: Record<string, unknown> = {
      maybeSingle: async () => ({ data: atualizando ? banco.salvo : banco.atual, error: null }),
      insert: async () => ({ error: null }),
      update: () => { atualizando = true; return q; },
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

vi.mock("@/hooks/useOrganization", () => ({
  useOrganization: () => ({
    data: { name: "Promo", primary_color: null, secondary_color: null, accent_color: null, favicon_url: "o1/favicon-1.png" },
  }),
}));

beforeEach(() => {
  banco.apagar.mockClear();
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
  it("é apagado depois de salvar, e só o que mudou", async () => {
    await organizationService.updateOrganization("o1", { logo_url: "o1/logo-2.png", favicon_url: "o1/favicon-1.png" }, "u1");
    expect(banco.apagar).toHaveBeenCalledWith(["o1/logo-1.png"]);
  });

  it("fica quando nada foi salvo (RLS filtrou a linha)", async () => {
    banco.salvo = null;
    await organizationService.updateOrganization("o1", { logo_url: "o1/logo-2.png" }, "u1");
    expect(banco.apagar).not.toHaveBeenCalled();
  });

  it("não tenta apagar URL legada nem arquivo de outra organização", async () => {
    banco.atual = { id: "o1", logo_url: "https://antigo/logo.png", favicon_url: "o2/favicon.png" };
    await organizationService.updateOrganization("o1", { logo_url: "o1/logo-2.png", favicon_url: null }, "u1");
    expect(banco.apagar).not.toHaveBeenCalled();
  });
});
