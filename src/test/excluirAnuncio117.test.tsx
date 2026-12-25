import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const deleteAnnouncement = vi.hoisted(() => vi.fn());

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useAnnouncements", () => ({
  useAnnouncements: () => ({
    announcements: [
      {
        id: "a1",
        title: "Volta do home office",
        content: "A partir de segunda.",
        category: "general",
        priority: "normal",
        published_at: new Date().toISOString(),
        expires_at: null,
        created_by: "u1",
        is_active: true,
        target_departments: [],
      },
    ],
    isLoading: false,
    createAnnouncement: vi.fn(),
    updateAnnouncement: vi.fn(),
    deleteAnnouncement,
    isCreating: false,
  }),
}));

import { AnnouncementPublisher } from "@/components/admin/AnnouncementPublisher";

beforeEach(() => vi.clearAllMocks());

/** E117 — a pergunta "Excluir anúncio?" precisa valer: nada é apagado antes da resposta. */
describe("E117 — confirmação antes de apagar anúncio", () => {
  it("clicar na lixeira pergunta primeiro, sem apagar", async () => {
    render(<AnnouncementPublisher />);

    fireEvent.click(screen.getByRole("button", { name: /Excluir anúncio Volta do home office/i }));

    expect(await screen.findByText("Excluir anúncio?")).toBeInTheDocument();
    expect(deleteAnnouncement).not.toHaveBeenCalled();
  });

  it('escolher "Manter" não apaga nada', async () => {
    render(<AnnouncementPublisher />);

    fireEvent.click(screen.getByRole("button", { name: /Excluir anúncio Volta do home office/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Manter" }));

    await waitFor(() => expect(screen.queryByText("Excluir anúncio?")).not.toBeInTheDocument());
    expect(deleteAnnouncement).not.toHaveBeenCalled();
  });

  it("confirmar apaga uma vez só", async () => {
    render(<AnnouncementPublisher />);

    fireEvent.click(screen.getByRole("button", { name: /Excluir anúncio Volta do home office/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Excluir anúncio" }));

    await waitFor(() => expect(deleteAnnouncement).toHaveBeenCalledTimes(1));
    expect(deleteAnnouncement).toHaveBeenCalledWith("a1");
  });
});