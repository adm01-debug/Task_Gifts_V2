import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { CampaignImportErrorsDialog } from "@/components/campaigns/CampaignImportErrorsDialog";
import type { CampaignImport, CampaignImportRow } from "@/services/campaignImportService";

const h = vi.hoisted(() => ({
  linhas: [] as CampaignImportRow[],
  carregando: false,
  erro: null as unknown,
}));

vi.mock("@/hooks/useCampaignImports", () => ({
  useCampaignImportRows: () => ({ data: h.linhas, isLoading: h.carregando, error: h.erro }),
}));

const lote: CampaignImport = {
  id: "imp-1",
  campaign_id: "c-1",
  file_name: "vendas-outubro.xlsx",
  source: "xlsx",
  status: "applied",
  total_rows: 10,
  valid_rows: 8,
  error_rows: 2,
  applied_rows: 8,
  skipped_rows: 0,
  total_amount: 1500,
  error_message: null,
  summary: null,
  applied_at: "2026-10-05T12:00:00.000Z",
  reverted_at: null,
  created_by: null,
  created_at: "2026-10-05T11:00:00.000Z",
};

function linha(over: Partial<CampaignImportRow> = {}): CampaignImportRow {
  return {
    id: "r-1",
    import_id: "imp-1",
    row_number: 3,
    seller_identifier: "123.456.789-00",
    user_id: null,
    amount: 250,
    reference_date: "2026-10-01",
    external_reference: null,
    dedupe_key: "k",
    status: "error",
    error_reason: "Colaborador não encontrado no diretório",
    ...over,
  };
}

describe("CampaignImportErrorsDialog", () => {
  it("lista as linhas recusadas com o motivo de cada uma", () => {
    h.linhas = [linha(), linha({ id: "r-2", row_number: 7, seller_identifier: "ana@empresa.com", error_reason: "Valor zerado" })];
    h.carregando = false;
    h.erro = null;
    render(<CampaignImportErrorsDialog lote={lote} onOpenChange={() => {}} />);

    expect(screen.getByText(/vendas-outubro\.xlsx/)).toBeInTheDocument();
    expect(screen.getByText(/Linha 3/)).toBeInTheDocument();
    expect(screen.getByText("Colaborador não encontrado no diretório")).toBeInTheDocument();
    expect(screen.getByText(/Linha 7/)).toBeInTheDocument();
    expect(screen.getByText("Valor zerado")).toBeInTheDocument();
  });

  it("diz explicitamente quando o lote não tem linha recusada", () => {
    h.linhas = [];
    h.carregando = false;
    h.erro = null;
    render(<CampaignImportErrorsDialog lote={lote} onOpenChange={() => {}} />);

    expect(screen.getByText("Nenhuma linha recusada neste lote.")).toBeInTheDocument();
  });

  it("mostra falha de leitura em vez de lista vazia", () => {
    h.linhas = [];
    h.carregando = false;
    h.erro = new Error("boom");
    render(<CampaignImportErrorsDialog lote={lote} onOpenChange={() => {}} />);

    expect(
      screen.getByText("Não foi possível carregar as linhas deste lote."),
    ).toBeInTheDocument();
  });
});
