import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Routes, Route, createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeAll, describe, expect, it, vi } from "vitest";
import WebhookSubscriptionNew from "@/pages/WebhookSubscriptionNew";
import { NavigationGuardProvider } from "@/contexts/NavigationGuardContext";

/**
 * Formulario de nova assinatura de webhook: sair com o formulario preenchido
 * precisa de confirmacao, tanto no Voltar do app quanto em link do router.
 */

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/hooks/useSoundFeedback", () => ({
  useSoundFeedback: () => ({ play: vi.fn() }),
}));

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});

function montar() {
  const router = createMemoryRouter(
    [
      {
        path: "*",
        element: (
          <NavigationGuardProvider>
            <Routes>
              <Route path="/admin/webhooks" element={<p>lista de webhooks</p>} />
              <Route path="/admin/webhooks/new" element={<WebhookSubscriptionNew />} />
            </Routes>
          </NavigationGuardProvider>
        ),
      },
    ],
    { initialEntries: ["/admin/webhooks", "/admin/webhooks/new"] },
  );
  return render(<RouterProvider router={router} />);
}

describe("WebhookSubscriptionNew - alteracoes nao salvas", () => {
  it("Cancelar com formulario preenchido pede confirmacao", async () => {
    montar();
    fireEvent.change(await screen.findByLabelText("Nome"), { target: { value: "Zapp Mensagens" } });

    fireEvent.click(screen.getByRole("button", { name: /cancelar/i }));

    expect(await screen.findByText("Descartar alterações?")).toBeInTheDocument();
    expect(screen.queryByText("lista de webhooks")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Descartar$/i }));
    expect(await screen.findByText("lista de webhooks")).toBeInTheDocument();
  });

  it("Cancelar com formulario vazio sai direto", async () => {
    montar();
    await screen.findByLabelText("Nome");

    fireEvent.click(screen.getByRole("button", { name: /cancelar/i }));

    expect(await screen.findByText("lista de webhooks")).toBeInTheDocument();
    expect(screen.queryByText("Descartar alterações?")).toBeNull();
  });

  it("continuar editando mantem o que foi digitado", async () => {
    montar();
    fireEvent.change(await screen.findByLabelText("Nome"), { target: { value: "Zapp Mensagens" } });
    fireEvent.click(screen.getByRole("button", { name: /cancelar/i }));
    await screen.findByText("Descartar alterações?");

    fireEvent.click(screen.getByRole("button", { name: /continuar editando/i }));

    await waitFor(() => expect(screen.queryByText("Descartar alterações?")).toBeNull());
    expect((screen.getByLabelText("Nome") as HTMLInputElement).value).toBe("Zapp Mensagens");
    expect(screen.queryByText("lista de webhooks")).toBeNull();
  });
});
