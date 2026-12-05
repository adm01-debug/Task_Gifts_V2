import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

const revogar = vi.fn().mockResolvedValue(undefined);
const rotacionar = vi.fn().mockResolvedValue({
  key_id: "k1",
  key_name: "Integração WMS",
  secret: "sk_novo",
  created_at: "2026-01-01T10:00:00Z",
});

vi.mock("@/services/apiKeysService", () => ({
  ROTATION_MAX_AGE_DAYS: 90,
  keysNeedingRotation: () => [],
  listApiKeys: () =>
    Promise.resolve([
      {
        id: "k1",
        name: "Integração WMS",
        key_prefix: "sk_live_ab",
        api_key: "sk_live_ab1234",
        permissions: ["read"],
        is_active: true,
        created_at: "2025-12-01T10:00:00Z",
        last_used_at: "2026-01-02T09:00:00Z",
        days_since_rotation: 3,
        scopes: [],
      },
    ]),
  setApiKeyActive: vi.fn(),
  deleteApiKey: (...args: unknown[]) => revogar(...args),
  rotateApiSecret: (...args: unknown[]) => rotacionar(...args),
}));

vi.mock("@/hooks/useHaptics", () => ({ triggerHaptic: vi.fn() }));
vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/admin/CreateApiKeyDialog", () => ({ CreateApiKeyDialog: () => null }));
vi.mock("@/components/admin/IssuedCredentialDialog", () => ({ IssuedCredentialDialog: () => null }));

import ApiKeysAdmin from "@/pages/ApiKeysAdmin";

function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <ApiKeysAdmin />
    </QueryClientProvider>,
  );
}

describe("revogar e rotacionar chave de API pedem confirmação (etapa 111)", () => {
  it("a lixeira abre o diálogo e só revoga depois de confirmar", async () => {
    renderizar();
    const lixeira = await screen.findByRole("button", { name: /remover chave integração wms/i });

    fireEvent.click(lixeira);
    expect(await screen.findByText(/revogar a chave "integração wms"\?/i)).toBeInTheDocument();
    expect(revogar).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /revogar chave/i }));
    await waitFor(() => expect(revogar).toHaveBeenCalledWith("k1"));
  });

  it("cancelar mantém a chave", async () => {
    renderizar();
    fireEvent.click(await screen.findByRole("button", { name: /remover chave integração wms/i }));
    fireEvent.click(await screen.findByRole("button", { name: /manter chave/i }));

    await waitFor(() => expect(screen.queryByText(/revogar a chave/i)).toBeNull());
    expect(revogar).not.toHaveBeenCalled();
  });

  it("rotacionar também passa por confirmação", async () => {
    renderizar();
    fireEvent.click(await screen.findByRole("button", { name: /^rotacionar$/i }));
    expect(await screen.findByText(/rotacionar o segredo de "integração wms"\?/i)).toBeInTheDocument();
    expect(rotacionar).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /rotacionar segredo/i }));
    await waitFor(() => expect(rotacionar).toHaveBeenCalledWith("k1"));
  });
});