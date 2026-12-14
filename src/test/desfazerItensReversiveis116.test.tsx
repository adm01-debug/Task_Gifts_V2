import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Etapa 116: o desfazer precisa existir onde a acao e reversivel e o tempo do
 * aviso tem de dar para ler e alcancar o botao.
 */

const { toasto, desfazer, ativarAsync, arquivarAsync, apagar, comentar } = vi.hoisted(() => ({
  toasto: vi.fn(() => "toast-1"),
  desfazer: vi.fn(),
  ativarAsync: vi.fn(() => Promise.resolve()),
  arquivarAsync: vi.fn(() => Promise.resolve()),
  apagar: vi.fn(),
  comentar: vi.fn(() => Promise.resolve()),
}));

vi.mock("sonner", () => {
  const toast = toasto as unknown as { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  toast.success = vi.fn();
  toast.error = vi.fn();
  return { toast };
});

vi.mock("@/components/UndoToast", () => ({
  TEMPO_DESFAZER_MS: 8000,
  showUndoToast: (opcoes: unknown) => desfazer(opcoes),
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useFormTelemetry", () => ({
  useFormTelemetry: () => ({ iniciar: vi.fn(), enviado: vi.fn(), falhou: vi.fn() }),
}));

const quest = {
  id: "q1",
  title: "Semana do Cliente",
  status: "active",
  description: "",
  xp_reward: 10,
  coin_reward: 5,
  difficulty: "easy",
} as never;

vi.mock("@/hooks/useQuests", () => ({
  useMyQuests: () => ({ data: [quest], isLoading: false }),
  useActivateQuest: () => ({
    mutate: (_id: string, opcoes?: { onSuccess?: () => void }) => opcoes?.onSuccess?.(),
    mutateAsync: ativarAsync,
  }),
  useArchiveQuest: () => ({
    mutate: (_id: string, opcoes?: { onSuccess?: () => void }) => opcoes?.onSuccess?.(),
    mutateAsync: arquivarAsync,
  }),
  useDeleteQuest: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/components/manager/QuestStatsModal", () => ({ QuestStatsModal: () => null }));
vi.mock("@/components/manager/AtribuirQuestDialog", () => ({ AtribuirQuestDialog: () => null }));
vi.mock("@/components/manager/QuestCard", () => ({
  QuestCard: ({ quest: q, onArchive, onActivate }: { quest: { title: string }; onArchive: (q: unknown) => void; onActivate: (q: unknown) => void }) => (
    <div>
      <button onClick={() => onArchive(q)}>arquivar {q.title}</button>
      <button onClick={() => onActivate(q)}>ativar {q.title}</button>
    </div>
  ),
}));

const comentario = {
  id: "c1",
  activity_id: "a1",
  user_id: "u1",
  content: "Combinado para sexta",
  created_at: new Date().toISOString(),
  user: { display_name: "Ana" },
} as never;

vi.mock("@/components/ui/icon-button", () => ({
  IconButton: ({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) => (
    <button aria-label={label} onClick={onClick} disabled={disabled} />
  ),
}));

vi.mock("@/hooks/useActivityComments", () => ({
  useActivityComments: () => ({ comments: [comentario], isLoading: false }),
  useAddComment: () => ({ mutateAsync: comentar }),
  useDeleteComment: () => ({
    mutate: (id: string, opcoes?: { onSuccess?: () => void }) => {
      apagar(id);
      opcoes?.onSuccess?.();
    },
  }),
}));

import { QuestsList } from "@/components/manager/QuestsList";
import { ActivityComments } from "@/components/ActivityComments";

function ultimaOpcao() {
  const chamadas = desfazer.mock.calls;
  return chamadas[chamadas.length - 1]?.[0] as { message: string; undoneMessage: string; onUndo: () => Promise<void> };
}

describe("etapa 116 - desfazer nos itens reversiveis", () => {
  beforeEach(() => {
    desfazer.mockClear();
    ativarAsync.mockClear();
    arquivarAsync.mockClear();
    apagar.mockClear();
    comentar.mockClear();
  });

  it("arquivar quest oferece desfazer que reativa a mesma quest, com o nome no aviso", async () => {
    render(
      <MemoryRouter>
        <QuestsList />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: /arquivar semana do cliente/i }));

    await waitFor(() => expect(desfazer).toHaveBeenCalledTimes(1));
    const opcao = ultimaOpcao();
    expect(opcao.message).toContain("Semana do Cliente");
    expect(opcao.undoneMessage).toContain("Semana do Cliente");

    await act(async () => {
      await opcao.onUndo();
    });
    expect(ativarAsync).toHaveBeenCalledWith("q1");
  });

  it("ativar quest oferece desfazer que arquiva de volta", async () => {
    render(
      <MemoryRouter>
        <QuestsList />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: /ativar semana do cliente/i }));

    await waitFor(() => expect(desfazer).toHaveBeenCalledTimes(1));
    await act(async () => {
      await ultimaOpcao().onUndo();
    });
    expect(arquivarAsync).toHaveBeenCalledWith("q1");
  });

  it("comentario apagado volta com o mesmo texto do autor ao desfazer", async () => {
    render(<ActivityComments activityId="a1" isOpen onToggle={() => {}} commentCount={1} />);

    fireEvent.click(screen.getAllByRole("button", { name: /excluir comentario/i })[0]);

    await waitFor(() => expect(apagar).toHaveBeenCalledWith("c1"));
    expect(desfazer).toHaveBeenCalledTimes(1);

    await act(async () => {
      await ultimaOpcao().onUndo();
    });
    expect(comentar).toHaveBeenCalledWith({
      activityId: "a1",
      userId: "u1",
      content: "Combinado para sexta",
    });
  });
});
