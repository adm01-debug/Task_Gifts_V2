import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const { invocar, papel, toast } = vi.hoisted(() => ({
  invocar: vi.fn(),
  papel: { isAdmin: true },
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/requestId", () => ({ invokeEdgeSafe: invocar }));
vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => papel }));
vi.mock("sonner", () => ({ toast }));

import { EnviarAlertasDeCompetencia } from "@/components/manager/EnviarAlertasDeCompetencia";

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EnviarAlertasDeCompetencia />
    </QueryClientProvider>,
  );
const confirmar = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Enviar alertas" }));
  const dialogo = await screen.findByRole("alertdialog");
  expect(invocar).not.toHaveBeenCalled();
  fireEvent.click([...dialogo.querySelectorAll("button")].find((b) => b.textContent === "Enviar alertas")!);
};
const resposta = (...criadas: number[]) => ({
  data: {
    success: true,
    analyzed: criadas.length,
    results: criadas.map((n, i) => ({ userId: `u${i}`, gaps: [], notificationsCreated: n })),
  },
  error: null,
  requestId: "r1",
});

describe("botão Enviar alertas de competência", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    papel.isAdmin = true;
  });

  it("só chama a edge depois da confirmação e conta os avisos enviados", async () => {
    invocar.mockResolvedValue(resposta(1, 0, 1));
    montar();
    await confirmar();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("2 alertas de competência enviados"));
    expect(invocar).toHaveBeenCalledWith("competency-alerts", { body: { checkAllUsers: true } });
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("diz quando não havia ninguém para avisar", async () => {
    invocar.mockResolvedValue(resposta(0, 0));
    montar();
    await confirmar();
    await waitFor(() => expect(toast.info).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("mostra erro quando a edge falha", async () => {
    invocar.mockResolvedValue({ data: null, error: { message: "403" }, requestId: "r2" });
    montar();
    await confirmar();
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });

  it("não aparece para quem não é admin", () => {
    papel.isAdmin = false;
    montar();
    expect(screen.queryByRole("button", { name: "Enviar alertas" })).not.toBeInTheDocument();
  });
});
