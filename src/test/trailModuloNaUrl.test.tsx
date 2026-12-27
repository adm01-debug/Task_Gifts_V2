import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const iniciarModulo = vi.fn();

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/hooks/useSoundFeedback", () => ({ useSoundFeedback: () => ({ playSound: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const modulos = [
  { id: "m1", title: "Modulo Um", content_type: "text", duration_minutes: 5, xp_reward: 10, order_index: 0 },
  { id: "m2", title: "Modulo Dois", content_type: "text", duration_minutes: 5, xp_reward: 10, order_index: 1 },
];

vi.mock("@/hooks/useTrails", () => ({
  useTrailWithModules: () => ({
    data: { id: "t1", title: "Trilha Teste", description: "desc", modules: modulos },
    isLoading: false,
  }),
  useUserEnrollments: () => ({ data: [{ trail_id: "t1" }], isLoading: false }),
  useModuleProgress: () => ({ data: [], isLoading: false }),
  useEnrollInTrail: () => ({ mutateAsync: vi.fn() }),
  useStartModule: () => ({ mutateAsync: iniciarModulo, isPending: false }),
  useCompleteModule: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ isAdmin: false, isManager: false }) }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/contexts/BreadcrumbLabelContext", () => ({
  useBreadcrumbLabel: vi.fn(),
  useBreadcrumbLabels: () => ({ registrados: {} }),
}));
vi.mock("@/components/lms/ModuleViewer", () => ({
  default: ({ module, onClose }: { module: { title: string }; onClose: () => void }) => (
    <div role="dialog" aria-label="viewer">
      <span>Viewer de {module.title}</span>
      <button onClick={onClose}>Fechar</button>
    </div>
  ),
}));

import TrailDetail from "@/pages/TrailDetail";

function Url() {
  const { search } = useLocation();
  return <span data-testid="url">{search}</span>;
}

function montar(entrada: string) {
  // PageShell usa o QueryClient (botao de atualizar a pagina).
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entrada]}>
        <Routes>
          <Route path="/trails/:id" element={<><TrailDetail /><Url /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Card do modulo na lista (o Card tem role="button" e aria-label do titulo). */
const cardDoModulo = (titulo: string) => screen.getByRole("button", { name: titulo });

describe("modulo ativo na URL da trilha", () => {
  beforeEach(() => {
    iniciarModulo.mockReset();
    iniciarModulo.mockResolvedValue({});
  });

  it("abre o viewer direto quando a URL traz ?modulo=", async () => {
    montar("/trails/t1?modulo=m2");
    await waitFor(() =>
      expect(screen.getByRole("dialog")).toHaveTextContent("Viewer de Modulo Dois"),
    );
  });

  it("sem ?modulo= a pagina abre sem viewer", async () => {
    montar("/trails/t1");
    await waitFor(() => expect(cardDoModulo("Modulo Um")).toBeTruthy());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("clicar no modulo abre e coloca ?modulo= na URL", async () => {
    montar("/trails/t1");
    await waitFor(() => expect(cardDoModulo("Modulo Um")).toBeTruthy());

    fireEvent.click(cardDoModulo("Modulo Um"));

    await waitFor(() => expect(iniciarModulo).toHaveBeenCalledTimes(1));
    expect(iniciarModulo.mock.calls[0][0]).toBe("m1");
    await waitFor(() => expect(screen.getByTestId("url")).toHaveTextContent("?modulo=m1"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Viewer de Modulo Um");
  });

  it("modulo bloqueado nao abre o viewer", async () => {
    montar("/trails/t1");
    await waitFor(() => expect(cardDoModulo("Modulo Dois")).toBeTruthy());

    fireEvent.click(cardDoModulo("Modulo Dois"));

    expect(iniciarModulo).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("fechar o viewer remove ?modulo= da URL", async () => {
    montar("/trails/t1?modulo=m1");
    await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());

    fireEvent.click(screen.getByText("Fechar"));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("url").textContent).toBe("");
  });

  it("o Voltar da propria pagina fecha o modulo antes de sair da trilha", async () => {
    montar("/trails/t1?modulo=m1");
    await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());

    // Desktop e celular mostram a seta "Voltar" com o mesmo aria-label.
    fireEvent.click(screen.getAllByRole("link", { name: /^voltar/i })[0]);

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("url").textContent).toBe("");
  });

  it("falha ao iniciar o modulo nao abre o viewer", async () => {
    iniciarModulo.mockRejectedValue(new Error("boom"));
    montar("/trails/t1");
    await waitFor(() => expect(cardDoModulo("Modulo Um")).toBeTruthy());

    fireEvent.click(cardDoModulo("Modulo Um"));

    await waitFor(() => expect(iniciarModulo).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

/**
 * E038 do PLANO-150: as duas colunas da grade precisam poder encolher, senao o
 * conteudo do modulo empurra a pagina para fora da tela no celular.
 */
describe("E038 colunas do detalhe da trilha", () => {
  it("as duas colunas da grade levam min-w-0", async () => {
    const { container } = montar("/trails/t1");
    await waitFor(() => expect(cardDoModulo("Modulo Um")).toBeTruthy());

    const colunas = Array.from(container.querySelector(".lg\\:grid-cols-12")!.children);

    expect(colunas).toHaveLength(2);
    for (const coluna of colunas) expect(coluna.classList).toContain("min-w-0");
  });
});
