import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BoxDetailView } from "@/components/admin/ninebox/BoxDetailView";
import { Dialog, DialogContent } from "@/components/ui/dialog";

/**
 * `useUpdateNineBoxEvaluation` existia sem nenhuma tela: uma nota errada de
 * 9-Box ficava errada para sempre.
 */

const atualizar = vi.fn();

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "gestor" } }) }));
vi.mock("@/hooks/useNineBox", () => ({
  useUpdateNineBoxEvaluation: () => ({ mutate: atualizar, isPending: false }),
}));
vi.mock("@/services/pdiGeneratorService", () => ({
  pdiGeneratorService: { generatePDIFromNineBox: vi.fn() },
}));

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Dialog open>
        <DialogContent>
      <BoxDetailView
        box={5}
        evaluations={[
          {
            id: "e1",
            user_id: "u1",
            performance_score: 50,
            potential_score: 55,
            performance_notes: "Entrega no prazo",
            potential_notes: null,
            strengths: null,
            development_areas: ["Delegação"],
            evaluation_period: "2026-Q4",
            created_at: "2026-12-01T10:00:00Z",
          },
        ]}
        profiles={[{ id: "u1", display_name: "Ana Lima", avatar_url: null, email: "ana@promo.com" }]}
      />
        </DialogContent>
      </Dialog>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

describe("Revisar avaliação 9-Box", () => {
  it("abre a revisão e salva as notas atuais da avaliação", async () => {
    montar();

    fireEvent.click(screen.getByRole("button", { name: /Revisar/i }));
    expect(await screen.findByText(/Revisar avaliação/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Salvar revisão/i }));

    await waitFor(() =>
      expect(atualizar).toHaveBeenCalledWith(
        { id: "e1", performance_score: 50, potential_score: 55, performance_notes: "Entrega no prazo", potential_notes: null },
        expect.anything(),
      ),
    );
  });
});
