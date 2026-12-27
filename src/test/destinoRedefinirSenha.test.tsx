import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import {
  destinoAposRedefinirSenha,
  deveRedirecionarDaRedefinicao,
} from "@/lib/redirecionamentoSeguro";

const sessao = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: sessao.user, loading: false }) }));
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
import { TooltipProvider } from "@/components/ui/tooltip";

const Destino = () => {
  const local = useLocation();
  return <span data-testid="destino">{`${local.pathname}${local.search}`}</span>;
};

const montar = (caminho: string) =>
  render(
    <TooltipProvider>
      <MemoryRouter initialEntries={[caminho]}>
        <Routes>
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/auth" element={<Destino />} />
          <Route path="/" element={<Destino />} />
        </Routes>
      </MemoryRouter>
    </TooltipProvider>,
  );

describe("Destino depois da redefinição de senha (etapa 31)", () => {
  beforeEach(() => {
    sessionStorage.clear();
    sessao.user = null;
  });

  it("logado que abre o link do gestor vê o formulário, sem ser expulso (etapa 166)", async () => {
    sessao.user = { id: "u1" };
    montar("/reset-password?token=abc-123");
    expect(await screen.findByRole("button", { name: /Redefinir senha/ }, { timeout: 5000 })).toBeInTheDocument();
    // o guard antigo navegava depois de um await: dá a chance de ele agir
    await new Promise((ok) => setTimeout(ok, 50));
    expect(screen.queryByTestId("destino")).not.toBeInTheDocument();
  });

  it("quem está logado só é expulso de /reset-password quando não há token", () => {
    expect(deveRedirecionarDaRedefinicao(true, "")).toBe(true);
    expect(deveRedirecionarDaRedefinicao(true, "?redirect=%2Fclima")).toBe(true);
    expect(deveRedirecionarDaRedefinicao(true, "?token=abc-123")).toBe(false);
    expect(deveRedirecionarDaRedefinicao(false, "")).toBe(false);
  });

  it("link do e-mail de recuperação não expulsa para o dashboard (etapa 166)", () => {
    const hashRecuperacao = "#access_token=eyJhbGciOi&refresh_token=abc&type=recovery&expires_in=3600";
    expect(deveRedirecionarDaRedefinicao(true, "", hashRecuperacao)).toBe(false);
    expect(deveRedirecionarDaRedefinicao(true, "", hashRecuperacao.slice(1))).toBe(false);
    // PKCE: o Supabase entrega ?code= em vez do hash
    expect(deveRedirecionarDaRedefinicao(true, "?code=abc-def")).toBe(false);
    // sessão comum numa rota de redefinição sem nenhum sinal de recuperação
    expect(deveRedirecionarDaRedefinicao(true, "", "#toast=salvo")).toBe(true);
  });

  it("helper aceita só destino interno e descarta URL externa", () => {
    expect(destinoAposRedefinirSenha("?redirect=%2Fcampanhas%2Fx%3Faba%3Dranking")).toBe("/campanhas/x?aba=ranking");
    expect(destinoAposRedefinirSenha("?redirect=https%3A%2F%2Fevil.com")).toBe("/");
    expect(destinoAposRedefinirSenha("?redirect=%2F%2Fevil.com")).toBe("/");
    expect(destinoAposRedefinirSenha("")).toBe("/");
  });

  it("link inválido oferece 'Voltar ao login' levando de volta ao destino", async () => {
    montar("/reset-password?redirect=%2Fclima");
    const voltar = await screen.findByRole("link", { name: /Voltar ao login/ }, { timeout: 5000 });
    await waitFor(() => expect(voltar).toHaveAttribute("href", "/auth?redirect=%2Fclima"));
  });
});