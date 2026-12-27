import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { STATUS_LABELS, type OpinionFeedEntry } from "@/lib/opinionChannel";

const mudarSituacao = vi.fn();

vi.mock("@/hooks/useOpinions", () => ({
  useRespondToOpinion: () => ({ mutate: vi.fn(), isPending: false }),
  useGenerateOpinionActionPlan: () => ({ mutate: vi.fn(), isPending: false }),
  useOpinionResponses: () => ({ data: [] }),
  useSetOpinionStatus: () => ({ mutate: mudarSituacao, isPending: false }),
  useOpinionTags: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
  useAddOpinionTag: () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveOpinionTag: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { OpinionTreatmentDialog } from "@/components/engagement/opinions/OpinionTreatmentDialog";

const entrada: OpinionFeedEntry = {
  id: "o1",
  authorId: null,
  authorName: "Anônimo",
  isAnonymous: true,
  subject: "Ar-condicionado do 3º andar",
  content: "A sala fica muito quente à tarde.",
  category: "complaint",
  categoryLabel: "Reclamação",
  urgency: "high",
  urgencyLabel: "Alta",
  status: "new",
  statusLabel: STATUS_LABELS.new,
  departmentName: "Operações",
  supportCount: 4,
  responseCount: 0,
  viewerSupported: false,
  createdAt: new Date().toISOString(),
  sla: {
    state: "on_track",
    dueAt: new Date(Date.now() + 48 * 3600_000).toISOString(),
    hoursRemaining: 48,
    label: "Vence em 2 dias",
  },
};

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

beforeEach(() => {
  mudarSituacao.mockClear();
});

describe("Tratativa da manifestação", () => {
  it("move a situação sem exigir texto de resposta", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OpinionTreatmentDialog entry={entrada} onClose={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByText("Situação atual: Nova")).toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "Nova situação da manifestação" }));
    await user.click(screen.getByRole("option", { name: STATUS_LABELS.read }));

    expect(mudarSituacao).toHaveBeenCalledWith(
      { opinionId: "o1", status: "read" },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });
});
