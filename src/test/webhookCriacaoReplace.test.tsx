import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import WebhookSubscriptionNew from "@/pages/WebhookSubscriptionNew";

const navigate = vi.fn();
vi.mock("react-router-dom", async (orig) => {
  const real = await orig<typeof import("react-router-dom")>();
  return { ...real, useNavigate: () => navigate };
});

const maybeSingle = vi.fn();
const toastError = vi.fn();
// O app inteiro roda sob AccessibilityProvider (Providers.tsx:54): o Button dispara
// haptic/som antes do onClick e o BackLink tambem usa haptic.
vi.mock("@/hooks/useSoundFeedback", () => ({ useSoundFeedback: () => ({ playSound: vi.fn() }) }));
// O app inteiro roda sob AccessibilityProvider (Providers.tsx:54) e o BackLink
// usa feedback haptico; o teste precisa do mesmo ambiente.
// O Button tambem usa triggerHaptic (export estatico de useHaptics).
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: (m: string) => toastError(m) } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      insert: () => ({ select: () => ({ maybeSingle: () => maybeSingle() }) }),
    }),
    auth: { getSession: () => Promise.resolve({ data: { session: { access_token: "t" } } }) },
  },
}));

function preencherFormulario() {
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Teste" } });
  fireEvent.change(screen.getByLabelText("URL de destino"), { target: { value: "https://exemplo.com/hook" } });
  fireEvent.click(screen.getByText("task.completed"));
  fireEvent.click(screen.getByRole("button", { name: /criar assinatura/i }));
}

describe("criacao de webhook", () => {
  beforeEach(() => {
    navigate.mockClear();
    maybeSingle.mockReset();
    render(
      <MemoryRouter initialEntries={["/admin/webhooks/new"]}>
        <Routes>
          <Route path="/admin/webhooks/new" element={<WebhookSubscriptionNew />} />
        </Routes>
      </MemoryRouter>,
    );
  });

  it("depois de criar vai para a assinatura com replace", async () => {
    maybeSingle.mockResolvedValue({ data: { id: "w1" }, error: null });
    preencherFormulario();
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("/admin/webhooks/w1", { replace: true }),
    );
  });

  it("sem identificador nao navega para url invalida", async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    preencherFormulario();
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/identificador nao retornou/i)));
    expect(navigate).not.toHaveBeenCalled();
  });
});
