import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeAll } from "vitest";

/**
 * `useIssueCertification` tinha a mutation pronta e nenhum consumidor: o gestor
 * nao conseguia registrar certificacao presencial/externa de ninguem.
 */
const emitir = vi.hoisted(() => vi.fn());
const papel = vi.hoisted(() => ({ isAdmin: true }));

vi.mock("@/hooks/useCertifications", () => ({
  useTeamCertificationStatus: () => ({
    data: [
      {
        userId: "u1",
        displayName: "Carla",
        totalCertifications: 0,
        activeCertifications: 0,
        expiringCertifications: 0,
        expiredCertifications: 1,
        mandatoryMissing: 1,
      },
    ],
    isLoading: false,
  }),
  useMandatoryCertifications: () => ({ data: [] }),
  useCertifications: () => ({
    data: [
      { id: "c1", name: "NR-35", is_mandatory: true },
      { id: "c2", name: "Atendimento ao cliente", is_mandatory: false },
    ],
  }),
  useIssueCertification: () => ({ mutate: emitir, isPending: false }),
}));

vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ isAdmin: papel.isAdmin, isManager: true }) }));

import { EmitirCertificacaoDialog } from "@/components/certifications/EmitirCertificacaoDialog";
import { TeamCertificationsPanel } from "@/components/TeamCertificationsPanel";

function montar(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("emissão de certificação pelo gestor", () => {
  beforeAll(() => {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.setPointerCapture = () => {};
    Element.prototype.releasePointerCapture = () => {};
    Element.prototype.scrollIntoView = () => {};
  });

  it("exige colaborador e certificação antes de emitir", async () => {
    emitir.mockReset();
    montar(<EmitirCertificacaoDialog open onOpenChange={() => {}} />);

    expect(screen.getByRole("button", { name: "Emitir" })).toBeDisabled();

    fireEvent.click(screen.getByLabelText("Colaborador"));
    fireEvent.click(await screen.findByRole("option", { name: "Carla" }));

    fireEvent.click(screen.getByLabelText("Certificação"));
    fireEvent.click(await screen.findByRole("option", { name: /NR-35/ }));

    const botao = screen.getByRole("button", { name: "Emitir" });
    expect(botao).toBeEnabled();
    fireEvent.click(botao);

    await waitFor(() => expect(emitir).toHaveBeenCalledWith({ userId: "u1", certificationId: "c1" }, expect.anything()));
  });

  it("o atalho de emitir so aparece para admin (RLS exige admin para emitir a outro usuario)", async () => {
    papel.isAdmin = false;
    const { unmount } = montar(<TeamCertificationsPanel />);
    expect(screen.queryByRole("button", { name: /Emitir certificação/i })).toBeNull();
    unmount();

    papel.isAdmin = true;
    montar(<TeamCertificationsPanel />);
    expect(await screen.findByRole("button", { name: /Emitir certificação/i })).toBeInTheDocument();
  });
});
