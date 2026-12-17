import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProtectedRoute } from '../../components/rbac/ProtectedRoute';
import { useAuth } from '../../hooks/useAuth';
import { useRBAC } from '../../hooks/useRBAC';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import React from 'react';

vi.mock('@/components/auth/SegundoFatorGate', () => ({
  SegundoFatorGate: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../../hooks/useRBAC', () => ({
  useRBAC: vi.fn(),
}));

// `as never` troca os casts `as any` (8 warnings de no-explicit-any) sem abrir
// mao da checagem de tipos dos mocks.
const autenticar = (user: { id: string } | null, loading = false) =>
  vi.mocked(useAuth).mockReturnValue({
    user: user as never,
    session: null,
    loading,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
  });

const definirRbac = (canAccess: () => boolean) =>
  vi.mocked(useRBAC).mockReturnValue({ canAccess, isLoading: false } as never);

describe('ProtectedRoute', () => {
  it('should redirect to login if not authenticated', () => {
    autenticar(null);
    definirRbac(() => false);

    // Etapa 172: antes só se afirmava que o conteúdo não aparecia — uma tela em
    // branco ou um loader passariam no teste. Agora a rota /auth de destino
    // existe no router e a navegação é provada de fato, incluindo o `?redirect=`
    // que devolve a pessoa ao lugar de origem depois do login.
    render(
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route
            path="/auth"
            element={<div data-testid="login-screen">login</div>}
          />
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div data-testid="protected-content">Protected Content</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('login-screen')).toBeInTheDocument();
    expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
  });

  it('preserva o destino original na URL de login (?redirect=)', () => {
    autenticar(null);
    definirRbac(() => false);

    // O guard monta o `?redirect=` a partir de window.location (é o que o
    // BrowserRouter entrega em produção); no jsdom a URL do MemoryRouter não
    // aparece lá, então o endereço precisa ser refletido no window.
    window.history.replaceState({}, '', '/checkins?aba=hoje');

    function DestinoDoLogin() {
      const location = useLocation();
      return <div data-testid="query">{location.search}</div>;
    }

    render(
      <MemoryRouter initialEntries={['/checkins?aba=hoje']}>
        <Routes>
          <Route path="/auth" element={<DestinoDoLogin />} />
          <Route
            path="/checkins"
            element={
              <ProtectedRoute>
                <div data-testid="protected-content">Check-ins</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('query').textContent).toContain(
      encodeURIComponent('/checkins?aba=hoje')
    );
  });

  it('should show content if authenticated and no RBAC check needed', () => {
    autenticar({ id: '1' });
    definirRbac(() => true);

    render(
      <MemoryRouter>
        <ProtectedRoute>
          <div data-testid="protected-content">Protected Content</div>
        </ProtectedRoute>
      </MemoryRouter>
    );

    expect(screen.getByTestId('protected-content')).toBeInTheDocument();
  });

  it('should show access denied if RBAC check fails', () => {
    autenticar({ id: '1' });
    definirRbac(() => false);

    render(
      <MemoryRouter>
        <ProtectedRoute requiredRole="admin">
          <div data-testid="protected-content">Protected Content</div>
        </ProtectedRoute>
      </MemoryRouter>
    );

    expect(screen.getByText('Acesso negado')).toBeInTheDocument();
    expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
  });
});
