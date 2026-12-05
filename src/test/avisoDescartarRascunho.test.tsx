import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const createAnnouncement = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useAnnouncements", () => ({
  useAnnouncements: () => ({
    announcements: [],
    isLoading: false,
    createAnnouncement,
    updateAnnouncement: vi.fn(),
    deleteAnnouncement: vi.fn(),
    isCreating: false,
  }),
}));

import { AnnouncementPublisher } from "@/components/admin/AnnouncementPublisher";

beforeEach(() => vi.clearAllMocks());

function abrirEBloquear(texto: string) {
  fireEvent.click(screen.getByRole("button", { name: /Novo anúncio/i }));
  fireEvent.change(screen.getByPlaceholderText("Título do anúncio"), { target: { value: texto } });
  fireEvent.keyDown(document.body, { key: "Escape", code: "Escape" });
}

describe("fechar diálogo de anúncio com texto digitado pede confirmação", () => {
  it("mostra o aviso e mantém o texto se a pessoa continuar editando", async () => {
    render(<AnnouncementPublisher />);

    fireEvent.click(screen.getByRole("button", { name: /Novo anúncio/i }));
    fireEvent.change(screen.getByPlaceholderText("Título do anúncio"), { target: { value: "Volta do home office" } });
    fireEvent.keyDown(document.body, { key: "Escape", code: "Escape" });

    expect(await screen.findByText("Descartar o anúncio?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continuar editando" }));

    await waitFor(() => expect(screen.queryByText("Descartar o anúncio?")).not.toBeInTheDocument());
    expect((screen.getByPlaceholderText("Título do anúncio") as HTMLInputElement).value).toBe("Volta do home office");
  });

  it("descartar fecha o diálogo e limpa o campo", async () => {
    render(<AnnouncementPublisher />);

    fireEvent.click(screen.getByRole("button", { name: /Novo anúncio/i }));
    fireEvent.change(screen.getByPlaceholderText("Título do anúncio"), { target: { value: "Aviso de férias" } });
    fireEvent.keyDown(document.body, { key: "Escape", code: "Escape" });

    fireEvent.click(await screen.findByRole("button", { name: "Descartar" }));

    await waitFor(() => expect(screen.queryByPlaceholderText("Título do anúncio")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Novo anúncio/i }));
    expect((screen.getByPlaceholderText("Título do anúncio") as HTMLInputElement).value).toBe("");
  });

  it("diálogo vazio fecha direto, sem aviso", async () => {
    render(<AnnouncementPublisher />);
    fireEvent.click(screen.getByRole("button", { name: /Novo anúncio/i }));
    fireEvent.keyDown(document.body, { key: "Escape", code: "Escape" });

    await waitFor(() => expect(screen.queryByPlaceholderText("Título do anúncio")).not.toBeInTheDocument());
    expect(screen.queryByText("Descartar o anúncio?")).not.toBeInTheDocument();
  });
});
