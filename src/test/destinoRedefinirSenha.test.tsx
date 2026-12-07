import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import {
  destinoAposRedefinirSenha,
  CHAVE_DESTINO_POS_LOGIN,
  destinoPosLogin,
  deveRedirecionarDaRedefinicao,
} from "@/lib/redirecionamentoSeguro";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }), updateUser: vi.fn(), signOut: vi.fn() },
    rpc: vi.fn(),
  },
}));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ triggerHaptic: vi.fn(), buttonPress: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/hooks/useSoundFeedback", () => ({ useSoundFeedback: () => ({ playSound: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn(), info: vi.fn(), error: vi.fn() } }));

import ResetPassword from "@/pages/ResetPassword";

const Destino = () => {
  const local = useLocation();
  return <span data-testid="destino">{`${local.pathname}${local.search}`}</span>;
};

const montar = (caminho: string) =>
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <Routes>
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/auth" element={<Destino />} />
      </Routes>
    </MemoryRouter>,
  );

describe("Destino depois da redefinição de senha (etapa 31)", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("quem está logado só é expulso de /reset-password quando não há token", () => {
    expect(deveRedirecionarDaRedefinicao(true, "")).toBe(true);
    expect(deveRedirecionarDaRedefinicao(true, "?redirect=%2Fclima")).toBe(true);
    expect(deveRedirecionarDaRedefinicao(true, "?token=abc-123")).toBe(false);
    expect(deveRedirecionarDaRedefinicao(false, "")).toBe(false);
  });

  it("helper aceita só destino interno e descarta URL externa", () => {
    expect(destinoAposRedefinirSenha("?redirect=%2Fcampanhas%2Fx%3Faba%3Dranking")).toBe("/campanhas/x?aba=ranking");
    expect(destinoAposRedefinirSenha("?redirect=https%3A%2F%2Fevil.com")).toBe("/");
    expect(destinoAposRedefinirSenha("?redirect=%2F%2Fevil.com")).toBe("/");
    expect(destinoAposRedefinirSenha("")).toBe("/");
  });

  it("o destino guardado pelo Google mantém a query do deep link", () => {
    sessionStorage.setItem(CHAVE_DESTINO_POS_LOGIN, "/pesquisas/12?aba=resultados");
    expect(destinoPosLogin("")).toBe("/pesquisas/12?aba=resultados");
    // consumido uma única vez
    expect(destinoPosLogin("")).toBe("/");
  });

  it("link inválido oferece 'Voltar ao login' levando de volta ao destino", async () => {
    montar("/reset-password?redirect=%2Fclima");
    const voltar = await screen.findByRole("link", { name: /Voltar ao login/ }, { timeout: 5000 });
    await waitFor(() => expect(voltar).toHaveAttribute("href", "/auth?redirect=%2Fclima"));
  });
});