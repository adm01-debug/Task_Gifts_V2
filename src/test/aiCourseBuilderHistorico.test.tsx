import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const listSpy = vi.hoisted(() => vi.fn());

vi.mock("@/services/aiCourseBuilderService", () => ({
  aiCourseBuilderService: {
    listMyJobs: listSpy,
    getJob: vi.fn(),
    uploadAndCreateJob: vi.fn(),
    triggerBuild: vi.fn(),
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { AICourseBuilderDialog } from "@/components/trails/AICourseBuilderDialog";

const job = (id: string, file: string, status: "pending" | "processing" | "succeeded" | "failed", extra = {}) => ({
  id,
  user_id: "u1",
  status,
  source_file_path: `u1/${id}.pdf`,
  source_file_name: file,
  source_file_size: 1024,
  prompt_hint: null,
  generated_trail_id: status === "succeeded" ? `trail-${id}` : null,
  modules_created: status === "succeeded" ? 4 : 0,
  questions_created: status === "succeeded" ? 12 : 0,
  error_message: status === "failed" ? "PDF sem texto selecionavel" : null,
  started_at: null,
  completed_at: null,
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
  ...extra,
});

const renderDialog = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <AICourseBuilderDialog />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => listSpy.mockReset());

describe("geracoes anteriores de trilha por IA", () => {
  it("lista os jobs anteriores ao abrir o dialogo", async () => {
    listSpy.mockResolvedValue([
      job("j1", "manual-vendas.pdf", "succeeded"),
      job("j2", "scan-sem-texto.pdf", "failed"),
      job("j3", "onboarding.docx.pdf", "processing"),
    ]);

    renderDialog();
    fireEvent.click(screen.getByRole("button", { name: /Gerar trilha com IA/i }));

    expect(await screen.findByText(/manual-vendas.pdf — concluida/)).toBeInTheDocument();
    expect(screen.getByText(/scan-sem-texto.pdf — falhou/)).toBeInTheDocument();
    expect(screen.getByText(/onboarding.docx.pdf — processando/)).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledWith(5);
  });

  it("reabre uma geracao que falhou com o motivo gravado", async () => {
    listSpy.mockResolvedValue([job("j2", "scan-sem-texto.pdf", "failed")]);

    renderDialog();
    fireEvent.click(screen.getByRole("button", { name: /Gerar trilha com IA/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Abrir geracao scan-sem-texto.pdf/i }));

    await waitFor(() => expect(screen.getByText("PDF sem texto selecionavel")).toBeInTheDocument());
  });
});
