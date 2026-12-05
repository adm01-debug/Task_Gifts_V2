import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * Etapa 172 — no celular a busca era um botao escondido (`hidden sm:flex`) e a
 * lista vazia nao dizia se era "nada encontrado" ou "falhou a rede".
 */
const chamadas = { trails: 0, quests: 0, profiles: 0 };
let estado: "ok" | "erro" | "carregando" = "ok";

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useTrails", () => ({
  usePublishedTrails: (o?: { enabled?: boolean }) => {
    if (o?.enabled) chamadas.trails++;
    return { data: [], isLoading: estado === "carregando", isError: estado === "erro", refetch: vi.fn() };
  },
}));
vi.mock("@/hooks/useQuests", () => ({
  useQuests: (_s?: unknown, o?: { enabled?: boolean }) => {
    if (o?.enabled) chamadas.quests++;
    return { data: [] };
  },
}));
vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: (o?: { enabled?: boolean }) => {
    if (o?.enabled) chamadas.profiles++;
    return { data: [], isLoading: estado === "carregando", isError: estado === "erro", refetch: vi.fn() };
  },
}));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/components/search/SearchFilters", () => ({
  SearchFilters: () => null,
  getDifficultyColor: () => "",
}));

import { GlobalSearch } from "@/components/GlobalSearch";

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <GlobalSearch />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  chamadas.trails = 0;
  chamadas.quests = 0;
  chamadas.profiles = 0;
  estado = "ok";
  localStorage.clear();
});

describe("etapa 172 — busca no mobile e estados", () => {
  it("a lupa aparece na barra de cima no celular (nao mais hidden sm:flex)", () => {
    montar();
    const gatilho = screen.getByRole("button", { name: /abrir busca/i });
    expect(gatilho.className).not.toMatch(/hidden/);
    expect(gatilho.className).toMatch(/size-11/);
  });

  it("nao consulta dados ate a busca ser aberta", () => {
    montar();
    expect(chamadas).toEqual({ trails: 0, quests: 0, profiles: 0 });
  });
});
