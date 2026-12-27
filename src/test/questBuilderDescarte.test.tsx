import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Routes, Route, Link, createMemoryRouter, RouterProvider } from "react-router-dom";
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

vi.mock("@/components/ui/sonner", () => ({ toast: vi.fn() }));

/**
 * Data router de teste: o useBlocker da guarda so existe dentro de uma rota
 * do router, que e como o App monta em producao. Rota unica "*", como no App:
 * o <Routes> interno resolve os caminhos.
 */
function criarRouter(initialEntries: string[]) {
  return createMemoryRouter(
    [
      {
        path: "*",
        element: (
          <NavigationGuardProvider>
            <AccessibilityProvider>
              <Routes>
                <Route path="/manager" element={<><Link to="/quest-builder">criar quest</Link><p>painel do gestor</p></>} />
                <Route path="/quest-builder" element={<QuestBuilder />} />
              </Routes>
            </AccessibilityProvider>
          </NavigationGuardProvider>
        ),
      },
    ],
    { initialEntries },
  );
}

function montarComRouter() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><RouterProvider router={criarRouter(["/manager"])} /></QueryClientProvider>);
}

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={criarRouter(["/manager", "/quest-builder"])} />
    </QueryClientProvider>,
  );
}

function titulo() {
  return screen.getAllByLabelText(/T\u00edtulo da Missão/)[0] as HTMLInputElement;
}

describe("QuestBuilder - alteracoes nao salvas", () => {
  beforeEach(() => {
    mutateCreate.mockReset();
    // Sob carga o autosave de um teste anterior grava o rascunho, e o aviso de
    // recuperacao traz um segundo botao "Descartar".
    localStorage.clear();
  });

  it("Voltar sem alteracao sai direto", async () => {
    montar();
    expect(await screen.findByText("Monte uma missão para sua equipe")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: /voltar/i }));
    expect(await screen.findByText("painel do gestor")).toBeInTheDocument();
    expect(screen.queryByText("Você tem alterações não salvas")).toBeNull();
  });

  it("Voltar com titulo digitado abre o dialogo e nao navega", async () => {
    montar();
    expect(await screen.findByText("Monte uma missão para sua equipe")).toBeInTheDocument();
    fireEvent.change(titulo(), { target: { value: "Quest pela metade" } });

    fireEvent.click(screen.getByRole("link", { name: /voltar/i }));

    expect(await screen.findByText("Você tem alterações não salvas")).toBeInTheDocument();
    expect(screen.queryByText("painel do gestor")).toBeNull();
  });

  it("Descartar navega para a origem", async () => {
    montar();
    expect(await screen.findByText("Monte uma missão para sua equipe")).toBeInTheDocument();
    fireEvent.change(titulo(), { target: { value: "Quest pela metade" } });
    fireEvent.click(screen.getByRole("link", { name: /voltar/i }));

    fireEvent.click(await screen.findByRole("button", { name: /^Descartar$/i }));

    expect(await screen.findByText("painel do gestor")).toBeInTheDocument();
  });

  it("Salvar rascunho e sair salva antes de navegar", async () => {
    mutateCreate.mockResolvedValue({ id: "nova-1" });
    montar();
    expect(await screen.findByText("Monte uma missão para sua equipe")).toBeInTheDocument();
    fireEvent.change(titulo(), { target: { value: "Quest pela metade" } });
    fireEvent.change(screen.getByLabelText(/Descri\u00e7\u00e3o/) as HTMLTextAreaElement, { target: { value: "Quase pronta" } });
    fireEvent.click(screen.getByRole("link", { name: /voltar/i }));

    fireEvent.click(await screen.findByRole("button", { name: /Salvar rascunho e sair/i }));

    await waitFor(() => expect(mutateCreate).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("painel do gestor")).toBeInTheDocument();
  });

  it("Voltar do cabecalho com alteracao pendente abre o dialogo e so sai ao Descartar", async () => {
    montarComRouter();
    fireEvent.click(await screen.findByRole("link", { name: "criar quest" }));
    await screen.findByText("Monte uma missão para sua equipe");
    fireEvent.change(titulo(), { target: { value: "Quest pela metade" } });

    fireEvent.click(screen.getByRole("link", { name: /voltar para painel gestor/i }));

    expect(await screen.findByText("Você tem alterações não salvas")).toBeInTheDocument();
    expect(screen.queryByText("painel do gestor")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Descartar$/i }));
    expect(await screen.findByText("painel do gestor")).toBeInTheDocument();
  });

  it("Esc no dialogo cancela a navegacao e mantem o formulario", async () => {
    montarComRouter();
    fireEvent.click(await screen.findByRole("link", { name: "criar quest" }));
    await screen.findByText("Monte uma missão para sua equipe");
    fireEvent.change(titulo(), { target: { value: "Quest pela metade" } });

    fireEvent.click(screen.getByRole("link", { name: /voltar para painel gestor/i }));
    await screen.findByText("Você tem alterações não salvas");
    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });

    await waitFor(() => expect(screen.queryByText("Você tem alterações não salvas")).toBeNull());
    expect(titulo().value).toBe("Quest pela metade");
    expect(screen.queryByText("painel do gestor")).toBeNull();
  });
});
