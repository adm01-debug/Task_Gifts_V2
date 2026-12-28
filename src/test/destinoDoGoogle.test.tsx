// Etapa 56 / plano200 31: o Google volta em "/", sem `?redirect=`.
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { guardarDestinoOAuth, lerDestinoOAuth } from "@/lib/redirecionamentoSeguro";

const sessao = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: sessao.user, loading: false }) }));
vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ canAccess: () => true, isLoading: false }) }));
vi.mock("@/components/auth/SegundoFatorGate", () => ({
  SegundoFatorGate: ({ children }: { children: React.ReactNode }) => children,
}));

import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";

const Onde = () => {
  const local = useLocation();
  return <p data-testid="onde">{`${local.pathname}${local.search}`}</p>;
};

const abrirRaiz = (caminho = "/") =>
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <Routes>
        <Route path="/" element={<ProtectedRoute><Onde /></ProtectedRoute>} />
        <Route path="/loja" element={<ProtectedRoute><Onde /></ProtectedRoute>} />
        <Route path="*" element={<Onde />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  sessionStorage.clear();
  sessao.user = { id: "u1" };
});

describe("deep link depois do login com Google", () => {
  it("leva ao destino guardado e consome uma única vez", async () => {
    guardarDestinoOAuth("/pesquisas/12?aba=resultados");
    abrirRaiz();
    expect(await screen.findByText("/pesquisas/12?aba=resultados")).toBeInTheDocument();
    expect(lerDestinoOAuth()).toBeNull();
  });

  it("sem sessão o destino continua guardado para depois do login", async () => {
    sessao.user = null;
    guardarDestinoOAuth("/loja");
    abrirRaiz();
    expect(await screen.findByTestId("onde")).toHaveTextContent("/auth?redirect=");
    expect(lerDestinoOAuth()).toBe("/loja");
  });

  it("entrou por outro caminho: a sobra é descartada e não puxa o '/' depois", async () => {
    guardarDestinoOAuth("/pesquisas/12");
    abrirRaiz("/loja");
    expect(await screen.findByText("/loja")).toBeInTheDocument();
    expect(lerDestinoOAuth()).toBeNull();
  });

  it("sem destino a raiz abre normalmente", async () => {
    abrirRaiz();
    expect(await screen.findByTestId("onde")).toHaveTextContent(/^\/$/);
  });
});
