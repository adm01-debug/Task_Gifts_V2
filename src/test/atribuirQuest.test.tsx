import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AtribuirQuestDialog } from "@/components/manager/AtribuirQuestDialog";

/**
 * `useAssignQuest` estava pronto (insert em quest_assignments + notificacao no
 * sino) e sem consumidor: o gestor nao tinha como atribuir a missao.
 */

const atribuir = vi.fn();

vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({
    data: [
      { id: "u1", display_name: "Ana Lima" },
      { id: "u2", display_name: "Bruno Sa" },
    ],
    isLoading: false,
  }),
  useProfilesPublic: () => ({ data: [{ id: "u1", display_name: "Ana Lima" }] }),
}));

vi.mock("@/hooks/useQuests", () => ({
  useQuestAssignments: () => ({
    data: [{ id: "a1", user_id: "u1", quest_id: "q1", current_step: 1, completed_at: null }],
  }),
  useAssignQuest: () => ({ mutate: atribuir, isPending: false }),
}));

const quest = { id: "q1", title: "Onboarding seguro" } as never;

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Atribuir quest a participante", () => {
  it("atribui a missao ao colaborador escolhido e mostra quem ja participa", async () => {
    render(<AtribuirQuestDialog quest={quest} open onOpenChange={() => undefined} />);

    expect(screen.getByText("Ana Lima")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("combobox", { name: /Colaborador que recebe a missão/i }));
    fireEvent.click(await screen.findByRole("option", { name: "Bruno Sa" }));
    fireEvent.click(screen.getByRole("button", { name: /Atribuir missão/i }));

    await waitFor(() => expect(atribuir).toHaveBeenCalledWith({ questId: "q1", userId: "u2" }, expect.anything()));
  });
});
