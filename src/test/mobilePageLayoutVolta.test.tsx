import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { MobilePageLayout } from "@/components/mobile/MobilePageLayout";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ trigger: vi.fn(), buttonPress: vi.fn() }),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

function Tela({ nome }: { nome: string }) {
  const { pathname } = useLocation();
  return (
    <>
      <span data-testid="rota">{`${nome}:${pathname}`}</span>
      <MobilePageLayout title="Check-ins" backPath="/">
        <span>{nome}</span>
      </MobilePageLayout>
    </>
  );
}

function montar(entradas: string[], indice = entradas.length - 1) {
  return render(
    <MemoryRouter initialEntries={entradas} initialIndex={indice}>
      <Routes>
        <Route path="/checkins" element={<Tela nome="checkins" />} />
        <Route path="/profile" element={<Tela nome="perfil" />} />
        <Route path="/" element={<Tela nome="dashboard" />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("MobilePageLayout - Voltar respeita a origem", () => {
  beforeEach(() => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query.includes("max-width"),
          media: query,
          onchange: null,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          addListener: vi.fn(),
          removeListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList,
    );
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });

  it("volta para a tela anterior (Perfil), nao para o Dashboard", async () => {
    montar(["/profile", "/checkins"]);
    const voltar = screen.getByRole("link", { name: /voltar/i });
    act(() => { voltar.click(); });
    await waitFor(() => expect(screen.getByTestId("rota")).toHaveTextContent("perfil:/profile"));
  });

  it("sem historico interno cai no backPath", () => {
    montar(["/checkins"]);
    const voltar = screen.getByRole("link", { name: /voltar/i });
    act(() => { voltar.click(); });
    expect(screen.getByTestId("rota")).toHaveTextContent("dashboard:/");
  });
});
