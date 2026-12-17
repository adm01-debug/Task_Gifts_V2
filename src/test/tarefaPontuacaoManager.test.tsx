import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TarefaPontuacaoManager } from "@/components/admin/TarefaPontuacaoManager";

/**
 * A aba de pontuacao e o unico caminho para mudar quanto vale uma tarefa do
 * kit. Sem ela os valores ficam cravados no codigo do receptor.
 */

vi.mock("@/services/tarefaPontuacaoService", () => ({
  tarefaPontuacaoService: {
    carregar: vi.fn(async () => ({
      xp_padrao: 50,
      coins_padrao: 25,
      xp_por_hora_util_atraso: 10,
      bonus_antecipacao_percent: 10,
      percentual_xp_em_atraso: 100,
      percentual_moedas_em_atraso: 50,
      atualizado_em: null,
      atualizado_por: null,
    })),
    salvar: vi.fn(async () => ({})),
    listarVinculos: vi.fn(async () => []),
    vincular: vi.fn(async () => ({})),
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <TarefaPontuacaoManager />
    </QueryClientProvider>,
  );
}

describe("TarefaPontuacaoManager", () => {
  it("mostra os valores vigentes da config", async () => {
    renderizar();
    await waitFor(() => expect(screen.getByLabelText("XP por tarefa")).toHaveValue(50));
    expect(screen.getByLabelText("Moedas pagas na conclusao atrasada (%)")).toHaveValue(50);
  });

  it("salva o que o gestor digitou", async () => {
    const { tarefaPontuacaoService } = await import("@/services/tarefaPontuacaoService");
    renderizar();
    const campo = await screen.findByLabelText("XP por tarefa");
    await userEvent.clear(campo);
    await userEvent.type(campo, "80");
    await userEvent.click(screen.getByRole("button", { name: /salvar pontuacao/i }));
    await waitFor(() =>
      expect(tarefaPontuacaoService.salvar).toHaveBeenCalledWith(expect.objectContaining({ xp_padrao: 80 })),
    );
  });

  it("nao vincula sem id do DP e e-mail valido", async () => {
    renderizar();
    const botao = await screen.findByRole("button", { name: /^vincular$/i });
    expect(botao).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Id do colaborador no DP"), crypto.randomUUID());
    await userEvent.type(screen.getByLabelText("E-mail do perfil aqui"), "sem-arroba");
    expect(botao).toBeDisabled();
    await userEvent.type(screen.getByLabelText("E-mail do perfil aqui"), "@promo.com");
    await waitFor(() => expect(botao).toBeEnabled());
  });

  it("avisa quando nao ha vinculo algum", async () => {
    renderizar();
    expect(await screen.findByText(/nenhum colaborador vinculado/i)).toBeInTheDocument();
  });
});
