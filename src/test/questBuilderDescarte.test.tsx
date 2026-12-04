import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import QuestBuilder from "@/pages/QuestBuilder";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import { NavigationGuardProvider } from "@/contexts/NavigationGuardContext";

/**
 * Etapa 20: Voltar in-app com o formulario preenchido abria o dialogo em vez
 * de descartar tudo calado.
 */

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "gestor-1" }, session: null, loading: false }),
}));

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ hasRole: () => false }),
}));

const mutateCreate = vi.fn();
vi.mock("@/hooks/useQuests", () => ({
  useQuest: () => ({ data: null, isLoading: false, error: null }),
  useCreateQuest: () => ({ mutateAsync: mutateCreate, isPending: false }),
  useUpdateQuest: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/manager", "/quest-builder"]} initialIndex={1}>
        <NavigationGuardProvider>
          <AccessibilityProvider>
            <Routes>
              <Route path="/manager" element={<p>painel do gestor</p>} />
              <Route path="/quest-builder" element={<QuestBuilder />} />
            </Routes>
          </AccessibilityProvider>
        </NavigationGuardProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function titulo() {
  return screen.getAllByLabelText(/T\u00edtulo da Quest/)[0] as HTMLInputElement;
}

describe("QuestBuilder - alteracoes nao salvas", () => {
  beforeEach(() => mutateCreate.mockReset());

  it("Voltar sem alteracao sai direto", async () => {
    montar();
    expect(await screen.findByText("Monte uma trilha de aprendizado para sua equipe")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /voltar/i }));
    expect(await screen.findByText("painel do gestor")).toBeInTheDocument();
    expect(screen.queryByText("Voce tem alteracoes nao salvas")).toBeNull();
  });

  it("Voltar com titulo digitado abre o dialogo e nao navega", async () => {
    montar();
    expect(await screen.findByText("Monte uma trilha de aprendizado para sua equipe")).toBeInTheDocument();
    fireEvent.change(titulo(), { target: { value: "Quest pela metade" } });

    fireEvent.click(screen.getByRole("button", { name: /voltar/i }));

    expect(await screen.findByText("Voce tem alteracoes nao salvas")).toBeInTheDocument();
    expect(screen.queryByText("painel do gestor")).toBeNull();
  });

  it("Descartar navega para a origem", async () => {
    montar();
    expect(await screen.findByText("Monte uma trilha de aprendizado para sua equipe")).toBeInTheDocument();
    fireEvent.change(titulo(), { target: { value: "Quest pela metade" } });
    fireEvent.click(screen.getByRole("button", { name: /voltar/i }));

    fireEvent.click(await screen.findByRole("button", { name: /^Descartar$/i }));

    expect(await screen.findByText("painel do gestor")).toBeInTheDocument();
  });

  it("Salvar rascunho e sair salva antes de navegar", async () => {
    mutateCreate.mockResolvedValue({ id: "nova-1" });
    montar();
    expect(await screen.findByText("Monte uma trilha de aprendizado para sua equipe")).toBeInTheDocument();
    fireEvent.change(titulo(), { target: { value: "Quest pela metade" } });
    fireEvent.change(screen.getByLabelText(/Descri\u00e7\u00e3o/) as HTMLTextAreaElement, { target: { value: "Quase pronta" } });
    fireEvent.click(screen.getByRole("button", { name: /voltar/i }));

    fireEvent.click(await screen.findByRole("button", { name: /Salvar rascunho e sair/i }));

    await waitFor(() => expect(mutateCreate).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("painel do gestor")).toBeInTheDocument();
  });
});
