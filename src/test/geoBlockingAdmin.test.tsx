import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const espiao = vi.hoisted(() => ({
  getSettings: vi.fn(),
  listCountries: vi.fn(),
  getAccessLogs: vi.fn(),
  updateSettings: vi.fn(),
  addCountry: vi.fn(),
  toggleCountry: vi.fn(),
  deleteCountry: vi.fn(),
}));

vi.mock("@/services/geoBlockingService", () => ({
  geoBlockingService: {
    ...espiao,
    validateCountryCode: (codigo: string) => /^[A-Za-z]{2}$/.test(codigo.trim()),
  },
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

import { GeoBlockingManager } from "@/components/admin/GeoBlockingManager";

const CONFIG_DESLIGADA = {
  id: "cfg-1",
  is_enabled: false,
  block_unknown_countries: false,
  log_all_access: false,
  updated_by: null,
  updated_at: "2026-08-06T16:18:42Z",
};

const PAISES = [
  { id: "p1", country_code: "BR", country_name: "Brasil", is_active: true, created_by: null, created_at: "2026-08-06T16:18:42Z", updated_at: "2026-08-06T16:18:42Z" },
  { id: "p2", country_code: "US", country_name: "Estados Unidos", is_active: false, created_by: null, created_at: "2026-08-06T16:18:42Z", updated_at: "2026-08-06T16:18:42Z" },
];

const provedor = (filhos: ReactNode) => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={cliente}>{filhos}</QueryClientProvider>;
};

describe("GeoBlockingManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    espiao.getSettings.mockResolvedValue(CONFIG_DESLIGADA);
    espiao.listCountries.mockResolvedValue(PAISES);
    espiao.getAccessLogs.mockResolvedValue([]);
    espiao.updateSettings.mockResolvedValue({ ...CONFIG_DESLIGADA, is_enabled: true });
  });

  it("com o recurso desligado, avisa que nenhum país é bloqueado", async () => {
    render(provedor(<GeoBlockingManager />));

    expect(await screen.findByText("Bloqueio inativo")).toBeInTheDocument();
    expect(screen.getByText("Desligado")).toBeInTheDocument();
    expect(screen.getByText(/1 país\(es\) na lista de permitidos/)).toBeInTheDocument();
  });

  it("ligar a chave grava is_enabled no servidor", async () => {
    render(provedor(<GeoBlockingManager />));

    const chave = await screen.findByLabelText("Ativar bloqueio por país");
    fireEvent.click(chave);

    await waitFor(() => expect(espiao.updateSettings).toHaveBeenCalledWith({ is_enabled: true }));
  });

  it("lista os países com a quantidade de permitidos", async () => {
    render(provedor(<GeoBlockingManager />));

    expect(await screen.findByText("Brasil")).toBeInTheDocument();
    expect(screen.getByText("Estados Unidos")).toBeInTheDocument();
    expect(screen.getByText("Países permitidos (1 de 2)")).toBeInTheDocument();
  });

  it("recusa aparece no histórico com o motivo", async () => {
    espiao.getAccessLogs.mockResolvedValue([
      {
        id: "l1",
        ip_address: "186.207.138.55",
        country_code: "CN",
        country_name: null,
        was_allowed: false,
        reason: "pais fora da allowlist",
        endpoint: "/verify-ip",
        created_at: "2026-12-12T20:48:35Z",
      },
    ]);
    render(provedor(<GeoBlockingManager />));

    expect(await screen.findByText("Recusado")).toBeInTheDocument();
    expect(screen.getByText("pais fora da allowlist")).toBeInTheDocument();
    expect(screen.getByText("CN")).toBeInTheDocument();
  });

  it("erro ao ler a configuração não deixa a tela em branco", async () => {
    espiao.getSettings.mockRejectedValue(new Error("permission denied"));
    render(provedor(<GeoBlockingManager />));

    expect(await screen.findByText(/Não foi possível ler a configuração de geobloqueio/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tentar de novo/ })).toBeInTheDocument();
  });
});
