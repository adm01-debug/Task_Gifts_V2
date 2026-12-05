import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { WAGER_IMPORT_TEMPLATE } from "@/lib/wagerBulkImport";

const estado = vi.hoisted(() => ({ mutateAsync: vi.fn() }));

vi.mock("@/hooks/useWagerAdmin", () => ({
  useBulkImportWagerQuestions: () => ({
    mutateAsync: estado.mutateAsync,
    isPending: false,
  }),
}));

vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), warning: vi.fn(), error: vi.fn() }) }));

import { WagerBulkImportDialog } from "@/components/wager/WagerBulkImportDialog";
import { toast } from "sonner";

const linhas = WAGER_IMPORT_TEMPLATE.trim().split(/\r?\n/);
const corpo = (data: string, pergunta: string) =>
  [data, pergunta, "2 horas", "4 horas", "8 horas", "24 horas", "A", "media", "2", "100", "SLA.", "sim"].join(";");
const arquivo = [linhas[0], corpo("2026-08-01", "Pergunta um"), corpo("2026-08-02", "Pergunta dois"), corpo("2026-08-03", "Pergunta tres")].join("\n");

async function importarArquivo() {
  render(<WagerBulkImportDialog existingDates={[]} />);
  fireEvent.click(screen.getByRole("button", { name: /Importar CSV/ }));
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File([arquivo], "perguntas.csv", { type: "text/csv" })] } });
  await waitFor(() => expect(screen.getByText("perguntas.csv")).toBeTruthy());
  await waitFor(() => expect(screen.getByRole("button", { name: /^Importar 3 pergunta/ })).toBeTruthy());
}

describe("importação em lote de perguntas (etapa 154)", () => {
  beforeEach(() => {
    estado.mutateAsync.mockReset();
    vi.mocked(toast.warning).mockClear();
  });

  it("falha parcial remove as salvas, mostra motivo e reenvia só as falhas", async () => {
    estado.mutateAsync.mockResolvedValueOnce({
      saved: 1,
      failures: [
        { date: "2026-08-02", reason: "Já existe pergunta para esta data" },
        { date: "2026-08-03", reason: "Teto acima do limite" },
      ],
    });
    await importarArquivo();

    fireEvent.click(screen.getByRole("button", { name: /Importar 3 pergunta/ }));

    await waitFor(() => expect(screen.getByRole("button", { name: /Reenviar 2 que falharam/ })).toBeTruthy());
    expect(screen.queryByText(/Pergunta um/)).toBeNull();
    expect(screen.getByText(/Pergunta dois/)).toBeTruthy();
    expect(screen.getByText("Falhou no envio: Já existe pergunta para esta data")).toBeTruthy();
    expect(screen.getByText("Falhou no envio: Teto acima do limite")).toBeTruthy();

    estado.mutateAsync.mockResolvedValueOnce({ saved: 2, failures: [] });
    fireEvent.click(screen.getByRole("button", { name: /Reenviar 2 que falharam/ }));

    await waitFor(() => expect(estado.mutateAsync).toHaveBeenCalledTimes(2));
    const segunda = estado.mutateAsync.mock.calls[1][0] as Array<{ scheduledDate: string }>;
    expect(segunda.map((draft) => draft.scheduledDate)).toEqual(["2026-08-02", "2026-08-03"]);
    expect(toast.success).toHaveBeenCalledWith("2 pergunta(s) agendada(s) com sucesso.");
  });

  it("oferece o CSV das falhas com o motivo", async () => {
    const createObjectURL = vi.fn(() => "blob:x");
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL: vi.fn() });
    estado.mutateAsync.mockResolvedValueOnce({
      saved: 2,
      failures: [{ date: "2026-08-03", reason: "Data já agendada" }],
    });
    await importarArquivo();
    fireEvent.click(screen.getByRole("button", { name: /Importar 3 pergunta/ }));

    const baixar = await screen.findByRole("button", { name: /Baixar CSV das 1 falha/ });
    fireEvent.click(baixar);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
