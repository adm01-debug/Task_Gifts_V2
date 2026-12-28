import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A15: este arquivo reimplementava as funções dentro do próprio teste, então
// passava mesmo se a página quebrasse. Agora importa o código real de
// `AdminTelemetria` (helpers puros exportados) e exercita só o que existe lá.

const pdf = vi.hoisted(() => ({
  save: vi.fn(),
  text: vi.fn(),
  setFontSize: vi.fn(),
  autoTable: vi.fn(),
}));

// jsPDF é chamado com `new`; arrow function não serve como construtor.
vi.mock("jspdf", () => {
  class JsPdfFalso {
    setFontSize = pdf.setFontSize;
    text = pdf.text;
    save = pdf.save;
    autoTable = pdf.autoTable;
  }
  return { default: JsPdfFalso };
});
vi.mock("jspdf-autotable", () => ({ default: pdf.autoTable }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));
const { formatDuration, formatTime, getTimeThreshold, exportTelemetryCSV, exportTelemetryPDF } = await import(
  "@/pages/AdminTelemetria"
);

const row = (over: Partial<Record<string, unknown>> = {}) => ({
  id: "1",
  operation: "select",
  table_name: "profiles",
  rpc_name: null,
  duration_ms: 5000,
  record_count: 50,
  query_limit: 100,
  query_offset: 0,
  count_mode: "exact",
  severity: "slow",
  error_message: null,
  user_id: "u1",
  created_at: "2026-03-23T10:00:00Z",
  ...over,
});

let blobDeCapturado: Blob | null = null;

beforeEach(() => {
  blobDeCapturado = null;
  pdf.save.mockClear();
  pdf.autoTable.mockClear();
  vi.spyOn(URL, "createObjectURL").mockImplementation((b: Blob | MediaSource) => {
    blobDeCapturado = b as Blob;
    return "blob:x";
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("formatDuration", () => {
  it("mantem milissegundos abaixo de 1s", () => {
    expect(formatDuration(0)).toBe("0ms");
    expect(formatDuration(999)).toBe("999ms");
  });

  it("converte para segundos a partir de 1s com uma casa", () => {
    expect(formatDuration(1000)).toBe("1,0s");
    expect(formatDuration(1500)).toBe("1,5s");
    expect(formatDuration(12345)).toBe("12,3s");
  });
});

describe("formatTime", () => {
  it("formata em pt-BR com dia, mes e hora", () => {
    const saida = formatTime("2026-03-23T10:00:00Z");
    expect(saida).toMatch(/\d{2}\/\d{2}/);
    expect(saida).toMatch(/\d{2}:\d{2}:\d{2}/);
  });
});

describe("getTimeThreshold", () => {
  it.each([
    ["1h", 3600000],
    ["6h", 21600000],
    ["24h", 86400000],
    ["7d", 604800000],
  ] as const)("%s fica no passado correspondente", (filtro, ms) => {
    const diferenca = Date.now() - new Date(getTimeThreshold(filtro)).getTime();
    expect(Math.abs(diferenca - ms)).toBeLessThan(5000);
  });

  it("custom usa a data inicial fornecida", () => {
    const d = new Date("2026-01-15T00:00:00Z");
    expect(getTimeThreshold("custom", d)).toBe(d.toISOString());
  });

  it("custom sem data cai no padrao de 24h", () => {
    const diferenca = Date.now() - new Date(getTimeThreshold("custom")).getTime();
    expect(Math.abs(diferenca - 86400000)).toBeLessThan(5000);
  });
});

describe("exportTelemetryCSV", () => {
  it("gera CSV com BOM, cabecalho em portugues e separador ponto e virgula", async () => {
    exportTelemetryCSV([row()] as never);
    expect(blobDeCapturado).not.toBeNull();
    // Blob.text() descarta o BOM; os bytes crus provam que ele foi emitido.
    const bytes = new Uint8Array(await blobDeCapturado!.arrayBuffer());
    expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xef, 0xbb, 0xbf]);
    const texto = await blobDeCapturado!.text();
    expect(texto).toContain("Quando;Operação;Tabela/RPC");
    expect(texto).toContain("profiles");
    expect(texto).toContain("5000");
  });

  it("usa rpc_name quando existe, senao table_name, senao travessao", async () => {
    exportTelemetryCSV([
      row({ table_name: "profiles", rpc_name: "fn_xp" }),
      row({ table_name: "quests", rpc_name: null }),
      row({ table_name: null, rpc_name: null }),
    ] as never);
    const texto = await blobDeCapturado!.text();
    expect(texto).toContain("fn_xp");
    expect(texto).toContain("quests");
    expect(texto).toMatch(/unknown|-/);
  });

  it("escreve travessao para campos nulos", async () => {
    exportTelemetryCSV([row({ record_count: null, query_limit: null, count_mode: null, error_message: null })]);
    const texto = await blobDeCapturado!.text();
    expect(texto).toContain(";-;-;");
  });

  it("revoga a URL do blob depois do download", () => {
    exportTelemetryCSV([row()] as never);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:x");
  });
});

describe("exportTelemetryPDF", () => {
  it("monta a tabela com uma linha por registro e salva o arquivo", async () => {
    await exportTelemetryPDF([row(), row({ id: "2", severity: "error", error_message: "timeout" })]);
    expect(pdf.autoTable).toHaveBeenCalledTimes(1);
    const opcoes = pdf.autoTable.mock.calls[0][1];
    expect(opcoes.body).toHaveLength(2);
    expect(opcoes.body[1][6]).toBe("error");
    expect(pdf.save).toHaveBeenCalledWith(expect.stringMatching(/^telemetria_.*\.pdf$/));
  });

  it("trunca a mensagem de erro em 40 caracteres", async () => {
    const longo = "x".repeat(80);
    await exportTelemetryPDF([row({ error_message: longo })]);
    const opcoes = pdf.autoTable.mock.calls[0][1];
    expect(opcoes.body[0][7]).toHaveLength(40);
  });
});
