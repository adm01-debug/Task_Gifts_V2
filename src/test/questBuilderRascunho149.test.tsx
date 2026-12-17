import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QuestBuilder from "@/pages/QuestBuilder";

const mutacoes = vi.hoisted(() => ({ criar: vi.fn() }));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ hasRole: () => false }) }));
vi.mock("@/hooks/useQuests", () => ({
  useQuest: () => ({ data: undefined, isLoading: false, error: null }),
  useCreateQuest: () => ({ mutateAsync: mutacoes.criar }),
  useUpdateQuest: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock("@/components/quest-builder/QuestFormSections", () => ({
  BasicInfoSection: ({ title, setTitle, description, setDescription }: { title: string; setTitle: (v: string) => void; description: string; setDescription: (v: string) => void }) => (
    <>
      <input aria-label="Titulo da quest" value={title} onChange={(e) => setTitle(e.target.value)} />
      <input aria-label="Descricao da quest" value={description} onChange={(e) => setDescription(e.target.value)} />
    </>
  ),
  AdvancedSection: () => null,
  StepsSection: () => null,
}));
vi.mock("@/components/quest-builder/QuestPreview", () => ({ QuestPreview: () => null }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn() } }));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
  triggerHaptic: vi.fn(),
}));

const CHAVE = "quest-draft:v1:u1:new";

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/quest-builder"]}>
        <QuestBuilder />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("Rascunho local do QuestBuilder (etapa 149)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mutacoes.criar.mockReset();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("grava o que foi digitado e oferece retomar ao reabrir", async () => {
    const primeira = montar();
    fireEvent.change(screen.getByLabelText("Titulo da quest"), { target: { value: "Jornada do bem-estar" } });
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    const gravado = JSON.parse(window.localStorage.getItem(CHAVE)!);
    expect(gravado.v).toBe(1);
    expect(gravado.dados.title).toBe("Jornada do bem-estar");
    expect(screen.queryByRole("status", { name: /rascunho de/i })).toBeNull();

    primeira.unmount();
    montar();

    const aviso = (await screen.findAllByRole("status")).find((el) => /rascunho de/i.test(el.textContent ?? ""));
    expect(aviso).toBeDefined();
    expect(aviso).toHaveTextContent(/rascunho de/i);
    fireEvent.click(screen.getByRole("button", { name: "Retomar" }));

    await waitFor(() => expect(screen.getByLabelText("Titulo da quest")).toHaveValue("Jornada do bem-estar"));
    expect(screen.queryByRole("status", { name: /rascunho de/i })).toBeNull();
  });

  it("Descartar apaga o rascunho e nao volta a oferece-lo", async () => {
    window.localStorage.setItem(
      CHAVE,
      JSON.stringify({ v: 1, at: Date.now(), dados: { title: "Antigo", steps: [] } }),
    );
    montar();

    fireEvent.click(await screen.findByRole("button", { name: "Descartar" }));

    await waitFor(() => expect(window.localStorage.getItem(CHAVE)).toBeNull());
    expect(screen.getByLabelText("Titulo da quest")).toHaveValue("");
  });

  it("rascunho de formato antigo e ignorado", async () => {
    window.localStorage.setItem(CHAVE, JSON.stringify({ v: 0, at: Date.now(), dados: { title: "Velho" } }));
    montar();

    await waitFor(() => expect(screen.getByLabelText("Titulo da quest")).toHaveValue(""));
    expect(screen.queryByRole("status", { name: /rascunho de/i })).toBeNull();
  });

  it("salvar com sucesso limpa a chave do rascunho", async () => {
    mutacoes.criar.mockResolvedValue({ id: "q1" });
    montar();
    fireEvent.change(screen.getByLabelText("Titulo da quest"), { target: { value: "Quest salva" } });
    // Anexo A21: o schema central exige descrição de 10+ caracteres; antes a
    // tela só checava "não vazio" e salvava qualquer texto.
    fireEvent.change(screen.getByLabelText("Descricao da quest"), { target: { value: "Descricao da quest salva" } });
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(window.localStorage.getItem(CHAVE)).not.toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /salvar rascunho/i }));
    });

    expect(mutacoes.criar).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(window.localStorage.getItem(CHAVE)).toBeNull());
  });
});
