import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import QuestBuilder from "@/pages/QuestBuilder";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";

/**
 * Etapa 8 do plano de UX: "Editar quest" no QuestCard navega para
 * /quest-builder?edit=<id>, mas a pagina sempre criava uma quest nova.
 */

const navigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => navigate };
});

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "gestor-1" }, session: null, loading: false }),
}));

const hasRole = vi.fn();
vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ hasRole }),
}));

const mutateCreate = vi.fn();
const mutateUpdate = vi.fn();
const useQuestMock = vi.fn();
vi.mock("@/hooks/useQuests", () => ({
  useQuest: (id: string) => useQuestMock(id),
  useCreateQuest: () => ({ mutateAsync: mutateCreate, isPending: false }),
  useUpdateQuest: () => ({ mutateAsync: mutateUpdate, isPending: false }),
}));

vi.mock("@/components/ui/sonner", () => ({
  toast: vi.fn(),
}));

const questDoBanco = {
  id: "quest-1",
  created_by: "gestor-1",
  title: "Onboarding seguro",
  description: "Trilha de seguranca",
  icon: "\ud83d\udd12",
  difficulty: "hard",
  xp_reward: 300,
  coin_reward: 80,
  status: "draft",
  deadline_days: 7,
  max_participants: 25,
  tags: ["seguranca"],
  quest_steps: [
    { id: "s2", quest_id: "quest-1", title: "Segundo passo", description: "d2", order_index: 1, xp_reward: 40 },
    { id: "s1", quest_id: "quest-1", title: "Primeiro passo", description: "d1", order_index: 0, xp_reward: 30 },
  ],
  quest_assignments: [],
};

function montar(rota: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[rota]}>
        <AccessibilityProvider>
          <QuestBuilder />
        </AccessibilityProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Etapa 157: o formulario abre na 1a etapa e avanca validando cada uma. */
async function abrirPublicacao() {
  const avancar = await screen.findByRole("button", { name: /Avançar/i });
  fireEvent.click(avancar);
  fireEvent.click(await screen.findByRole("button", { name: /Avançar/i }));
  await waitFor(() => expect(screen.getByRole("status", { name: /^Passo 3 de/ })).toBeInTheDocument());
  return screen.getByRole("button", { name: /^Publicar missão$/ });
}

function campo(rotulo: RegExp | string) {
  return screen.getAllByLabelText(rotulo)[0] as HTMLInputElement;
}

beforeEach(() => {
  vi.clearAllMocks();
  hasRole.mockReturnValue(false);
  useQuestMock.mockReturnValue({ data: null, isLoading: false, error: null });
});

describe("QuestBuilder em modo edicao", () => {
  it("carrega a quest do banco e atualiza o mesmo id ao salvar", async () => {
    useQuestMock.mockReturnValue({ data: questDoBanco, isLoading: false, error: null });
    montar("/quest-builder?edit=quest-1");

    expect(useQuestMock).toHaveBeenCalledWith("quest-1");
    expect(await screen.findByText("Monte uma trilha de aprendizado para sua equipe")).toBeInTheDocument();
    expect(campo(/T\u00edtulo da Quest/).value).toBe("Onboarding seguro");

    fireEvent.click(screen.getByRole("button", { name: /Salvar rascunho/i }));

    await waitFor(() => expect(mutateUpdate).toHaveBeenCalledTimes(1));
    expect(mutateCreate).not.toHaveBeenCalled();
    const { id, updates, steps } = mutateUpdate.mock.calls[0][0];
    expect(id).toBe("quest-1");
    expect(updates.title).toBe("Onboarding seguro");
    expect(updates.xp_reward).toBe(300);
    expect(steps.map((s: { title: string }) => s.title)).toEqual(["Primeiro passo", "Segundo passo"]);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("id inexistente mostra erro com volta para quests, sem formulario", () => {
    montar("/quest-builder?edit=nao-existe");

    expect(screen.getByText(/encontrada/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Publicar missão/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: /Voltar para quests/i }));
    expect(navigate).toHaveBeenCalledWith("/manager");
  });

  it("quest de outro gestor nao abre para edicao, a menos que seja admin", () => {
    useQuestMock.mockReturnValue({ data: { ...questDoBanco, created_by: "outro" }, isLoading: false, error: null });
    montar("/quest-builder?edit=quest-1");
    expect(screen.getByText(/encontrada/)).toBeInTheDocument();
  });

  it("admin edita quest de outro gestor", async () => {
    hasRole.mockReturnValue(true);
    useQuestMock.mockReturnValue({ data: { ...questDoBanco, created_by: "outro" }, isLoading: false, error: null });
    montar("/quest-builder?edit=quest-1");
    expect(await screen.findByText("Monte uma trilha de aprendizado para sua equipe")).toBeInTheDocument();
  });

  it("sem edit na URL continua criando uma quest nova", async () => {
    mutateCreate.mockResolvedValue({ id: "nova-1" });
    montar("/quest-builder");

    expect(await screen.findByText("Monte uma trilha de aprendizado para sua equipe")).toBeInTheDocument();
    fireEvent.change(campo(/T\u00edtulo da Quest/), { target: { value: "Nova" } });
    fireEvent.change(screen.getByLabelText(/Descri\u00e7\u00e3o/) as HTMLTextAreaElement, { target: { value: "Descri\u00e7\u00e3o nova" } });
    fireEvent.click(screen.getByRole("button", { name: /Salvar rascunho/i }));

    await waitFor(() => expect(mutateCreate).toHaveBeenCalledTimes(1));
    expect(mutateUpdate).not.toHaveBeenCalled();
    expect(mutateCreate.mock.calls[0][0].quest.created_by).toBe("gestor-1");
  });

  it("publicar mostra o proximo passo e so navega quando a pessoa escolhe", async () => {
    mutateCreate.mockResolvedValue({ id: "nova-1" });
    montar("/quest-builder");

    expect(await screen.findByText("Monte uma trilha de aprendizado para sua equipe")).toBeInTheDocument();
    fireEvent.change(campo(/T\u00edtulo da Quest/), { target: { value: "Nova" } });
    fireEvent.change(screen.getByLabelText(/Descri\u00e7\u00e3o/) as HTMLTextAreaElement, { target: { value: "Descri\u00e7\u00e3o nova" } });

    const publicar = await abrirPublicacao();
    fireEvent.click(publicar);
    await waitFor(() => expect(mutateCreate).toHaveBeenCalledTimes(1));

    // Antes o finally reabilitava durante o toast de 1,5 s e o segundo clique criava outra quest.
    await waitFor(() => expect(publicar).toBeDisabled());
    fireEvent.click(publicar);
    expect(mutateCreate).toHaveBeenCalledTimes(1);

    // Anexo A14: nada de redirecionamento cego; o painel oferece o proximo passo.
    const painel = await screen.findByTestId("quest-publicada");
    expect(painel.textContent).toContain("Missão publicada");
    expect(navigate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Ver quests/i }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/manager", { replace: true }));
  });

  it("publicada permite criar outra sem recarregar a pagina", async () => {
    mutateCreate.mockResolvedValue({ id: "nova-1" });
    montar("/quest-builder");

    expect(await screen.findByText("Monte uma trilha de aprendizado para sua equipe")).toBeInTheDocument();
    fireEvent.change(campo(/T\u00edtulo da Quest/), { target: { value: "Nova" } });
    fireEvent.change(screen.getByLabelText(/Descri\u00e7\u00e3o/) as HTMLTextAreaElement, { target: { value: "Descri\u00e7\u00e3o nova" } });
    fireEvent.click(await abrirPublicacao());
    await screen.findByTestId("quest-publicada");

    fireEvent.click(screen.getByRole("button", { name: /^Criar outra$/i }));
    await waitFor(() => expect(screen.queryByTestId("quest-publicada")).not.toBeInTheDocument());
    expect((screen.getByLabelText(/T\u00edtulo da Quest/) as HTMLInputElement).value).toBe("");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("sair da tela durante o toast nao dispara a navegacao atrasada", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      mutateCreate.mockResolvedValue({ id: "nova-1" });
      const { unmount } = montar("/quest-builder");
      expect(await screen.findByText("Monte uma trilha de aprendizado para sua equipe")).toBeInTheDocument();
      fireEvent.change(campo(/T\u00edtulo da Quest/), { target: { value: "Nova" } });
      fireEvent.change(screen.getByLabelText(/Descri\u00e7\u00e3o/) as HTMLTextAreaElement, { target: { value: "Descri\u00e7\u00e3o nova" } });
      fireEvent.click(await abrirPublicacao());
      await waitFor(() => expect(mutateCreate).toHaveBeenCalledTimes(1));

      unmount();
      vi.advanceTimersByTime(3000);
      expect(navigate).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
