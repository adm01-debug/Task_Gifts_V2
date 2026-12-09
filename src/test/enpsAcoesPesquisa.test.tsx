import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SurveyCard, SurveyDetailView } from "@/components/admin/enps/ENPSSubComponents";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const mutateUpdate = vi.fn();
const updateState = { isPending: false };

vi.mock("@/hooks/useENPS", () => ({
  useUpdateENPSSurvey: () => ({ mutate: mutateUpdate, isPending: updateState.isPending }),
  useENPSSurvey: () => ({
    data: {
      id: "s1",
      title: "Clima do trimestre",
      starts_at: "2026-01-01T12:00:00.000Z",
      ends_at: "2026-01-31T12:00:00.000Z",
      status: "active",
    },
  }),
  useENPSSurveyStats: () => ({ data: undefined }),
  useENPSResponses: () => ({ data: [] }),
  useCreateENPSSurvey: () => ({ mutate: vi.fn(), isPending: false }),
}));

const pesquisa = {
  id: "s1",
  title: "Clima do trimestre",
  status: "active",
  starts_at: "2026-01-01T12:00:00.000Z",
  ends_at: "2026-01-31T12:00:00.000Z",
  is_anonymous: true,
  response_count: 0,
};

beforeAll(() => {
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture || (() => false);
  Element.prototype.setPointerCapture = Element.prototype.setPointerCapture || (() => {});
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture || (() => {});
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || (() => {});
});

beforeEach(() => {
  mutateUpdate.mockReset();
  mutateUpdate.mockImplementation((_vars, opts) => opts?.onSettled?.());
  document.body.style.pointerEvents = "";
});

beforeAll(() => {
  cleanup();
});

describe("acoes de status da pesquisa eNPS", () => {
  it("encerra a pesquisa depois da confirmacao", async () => {
    const user = userEvent.setup();
    render(<SurveyCard survey={pesquisa} onView={() => {}} onDelete={() => {}} />);

    await user.click(screen.getByRole("button", { name: "Acoes da pesquisa" }));
    await user.click(await screen.findByRole("menuitem", { name: /Encerrar pesquisa/ }));
    expect(mutateUpdate).not.toHaveBeenCalled();

    await user.click(await screen.findByRole("button", { name: "Encerrar pesquisa" }));
    await waitFor(() =>
      expect(mutateUpdate).toHaveBeenCalledWith({ id: "s1", status: "closed" }, expect.anything())
    );
  });

  it("publica a pesquisa em rascunho sem pedir confirmacao", async () => {
    const user = userEvent.setup();
    render(<SurveyCard survey={{ ...pesquisa, status: "draft" }} onView={() => {}} onDelete={() => {}} />);

    await user.click(screen.getByRole("button", { name: "Acoes da pesquisa" }));
    await user.click(await screen.findByRole("menuitem", { name: /Publicar pesquisa/ }));
    await waitFor(() => expect(mutateUpdate).toHaveBeenCalledWith({ id: "s1", status: "active" }));
  });

  it("mostra o titulo da pesquisa escolhida no detalhe", () => {
    render(
      <Dialog open>
        <DialogContent>
          <SurveyDetailView surveyId="s1" />
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByText("Clima do trimestre")).toBeTruthy();
    expect(screen.getByText((_, el) => el?.textContent === "01/01/2026 - 31/01/2026 · Ativa")).toBeTruthy();
  });
});
