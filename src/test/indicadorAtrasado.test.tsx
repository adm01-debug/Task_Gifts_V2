import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { ReactNode } from "react";
import { render, screen, act } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import { IndicadorAtrasado, ATRASO_PADRAO_MS, MINIMO_VISIVEL_PADRAO_MS } from "@/components/navigation/IndicadorAtrasado";
import { useMinimoVisivel } from "@/hooks/useMinimoVisivel";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";
import { MemoryRouter } from "react-router-dom";

const sessao = { user: null as null | { id: string }, loading: true };
vi.mock("@/components/auth/SegundoFatorGate", () => ({
  SegundoFatorGate: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => sessao }));
const rbac = { isLoading: true, canAccess: () => true };
vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => rbac }));

describe("fallback atrasado (etapa 70)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("nada vai para o DOM antes de 150 ms", () => {
    render(
      <IndicadorAtrasado>
        <p>Carregando</p>
      </IndicadorAtrasado>,
    );
    expect(screen.queryByText("Carregando")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(ATRASO_PADRAO_MS - 1);
    });
    expect(screen.queryByText("Carregando")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByText("Carregando")).toBeTruthy();
  });

  it("rota em cache (conteudo em 80 ms) nunca mostra o indicador", () => {
    const { unmount } = render(
      <IndicadorAtrasado>
        <p>Carregando</p>
      </IndicadorAtrasado>,
    );
    act(() => {
      vi.advanceTimersByTime(80);
    });
    unmount();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.queryByText("Carregando")).toBeNull();
  });

  it("useMinimoVisivel segura o indicador por 400 ms", () => {
    const { result, rerender } = renderHook(({ visivel }) => useMinimoVisivel(visivel), {
      initialProps: { visivel: false },
    });
    expect(result.current).toBe(false);

    rerender({ visivel: true });
    expect(result.current).toBe(true);

    // Conteudo chega em 80 ms: ainda segura.
    act(() => {
      vi.advanceTimersByTime(80);
    });
    rerender({ visivel: false });
    act(() => {
      vi.advanceTimersByTime(MINIMO_VISIVEL_PADRAO_MS - 200);
    });
    expect(result.current).toBe(true);

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current).toBe(false);
  });

  it("App, ProtectedRoute e o esqueleto usam o indicador atrasado", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
    const app = ler("src/App.tsx");
    expect(app).toMatch(/<IndicadorAtrasado>\s*<AppShellSkeleton \/>/);
    const protegida = ler("src/components/rbac/ProtectedRoute.tsx");
    const atrasados = protegida.match(/<IndicadorAtrasado>/g) ?? [];
    expect(atrasados.length).toBe(1);
    expect(protegida).not.toMatch(/return <AppShellSkeleton \/>;/);
  });

  it("ProtectedRoute segura o quadro de rota em cache por 400 ms", () => {
    sessao.user = null;
    sessao.loading = true;
    rbac.isLoading = true;
    const arvore = () => (
      <MemoryRouter>
        <ProtectedRoute minLevel={1}>
          <p>Conteudo protegido</p>
        </ProtectedRoute>
      </MemoryRouter>
    );
    const { rerender } = render(arvore());
    // Sessao guardada responde em 80 ms: auth e RBAC liberam juntos.
    act(() => {
      vi.advanceTimersByTime(80);
    });
    sessao.user = { id: "u1" };
    sessao.loading = false;
    rbac.isLoading = false;
    rerender(arvore());

    act(() => {
      vi.advanceTimersByTime(MINIMO_VISIVEL_PADRAO_MS - 100);
    });
    expect(screen.queryByText("Conteudo protegido")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByText("Conteudo protegido")).toBeTruthy();
  });
});
