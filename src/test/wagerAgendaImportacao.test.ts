import { describe, expect, it } from "vitest";
import * as modulo from "@/lib/wagerScheduleExport";
import { parseWagerImportCsv } from "@/lib/wagerBulkImport";
import type { AdminWagerQuestion } from "@/services/wagerAdminService";

function question(overrides: Partial<AdminWagerQuestion> = {}): AdminWagerQuestion {
  return {
    id: "q1",
    question: "Qual o prazo padrao de resposta?",
    options: [
      { id: "A", label: "2 horas" },
      { id: "B", label: "4 horas" },
      { id: "C", label: "8 horas" },
    ],
    correctOption: "C",
    explanation: "SLA institucional.",
    difficulty: "hard",
    multiplier: 2.5,
    maxStake: 250,
    scheduledDate: "2026-08-10",
    isActive: true,
    totalEntries: 12,
    correctEntries: 5,
    totalStaked: 900,
    coinsDelta: -150,
    ...overrides,
  };
}

/** Agenda no formato de arquivo que a importacao aceita (delimitador `;`). */
function agendaCsv(questions: readonly AdminWagerQuestion[]): string {
  const cabecalho = [
    "data",
    "pergunta",
    "alternativa_a",
    "alternativa_b",
    "alternativa_c",
    "correta",
    "dificuldade",
  ].join(";");
  const celula = (texto: string) =>
    /[;"]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  const linha = (q: AdminWagerQuestion) =>
    [
      q.scheduledDate,
      q.question,
      ...["A", "B", "C"].map((id) => q.options.find((o) => o.id === id)?.label ?? ""),
      q.correctOption,
      q.difficulty,
    ]
      .map(celula)
      .join(";");
  return [cabecalho, ...questions.map(linha)].join("\r\n");
}

describe("wagerScheduleExport — so o sanitizador de celula (E183)", () => {
  it("a tela nao exporta mais agenda em arquivo", () => {
    const exportados = Object.keys(modulo);
    expect(exportados).not.toContain("buildWagerScheduleCsv");
    expect(exportados).not.toContain("wagerScheduleFileName");
    expect(exportados).toEqual(["sanitizeExportedCell"]);
  });

  it("sanitizeExportedCell so remove apostrofo defensivo", () => {
    expect(modulo.sanitizeExportedCell("'=A1")).toBe("=A1");
    expect(modulo.sanitizeExportedCell("'Bom dia")).toBe("'Bom dia");
    expect(modulo.sanitizeExportedCell("")).toBe("");
  });
});

describe("importacao de agenda por arquivo", () => {
  it("reimporta sem erros e preserva os campos", () => {
    const report = parseWagerImportCsv(agendaCsv([question()]));
    expect(report.fatal).toEqual([]);
    expect(report.invalid).toEqual([]);
    const draft = report.valid[0].draft;
    expect(draft.scheduledDate).toBe("2026-08-10");
    expect(draft.question).toBe("Qual o prazo padrao de resposta?");
    expect(draft.options.map((o) => o.label)).toEqual(["2 horas", "4 horas", "8 horas"]);
    expect(draft.correctOption).toBe("C");
    expect(draft.difficulty).toBe("hard");
    expect(draft.isActive).toBe(true);
  });

  it("preserva enunciado com formula neutralizada", () => {
    const report = parseWagerImportCsv(agendaCsv([question({ question: "'=Prazo padrao?" })]));
    expect(report.valid[0].draft.question).toBe("=Prazo padrao?");
  });

  it("preserva delimitador dentro do texto entre aspas", () => {
    const csv = agendaCsv([question({ question: "Prazo; SLA; resposta?" })]);
    expect(parseWagerImportCsv(csv).valid[0].draft.question).toBe("Prazo; SLA; resposta?");
  });

  it("mantem a contagem de varias perguntas", () => {
    const report = parseWagerImportCsv(
      agendaCsv([
        question({ id: "a", scheduledDate: "2026-08-01" }),
        question({ id: "b", scheduledDate: "2026-08-02" }),
        question({ id: "c", scheduledDate: "2026-08-03" }),
      ]),
    );
    expect(report.valid).toHaveLength(3);
  });

  it("detecta conflito com a agenda atual", () => {
    const csv = agendaCsv([question()]);
    expect(parseWagerImportCsv(csv, ["2026-08-10"]).rows[0].conflict).toBe(true);
  });

  it("aceita pergunta com 6 alternativas", () => {
    const options = ["A", "B", "C", "D", "E", "F"].map((id, i) => ({
      id,
      label: `Opcao ${i + 1}`,
    }));
    const cabecalho = [
      "data", "pergunta", "alternativa_a", "alternativa_b", "alternativa_c",
      "alternativa_d", "alternativa_e", "alternativa_f", "correta", "dificuldade",
    ].join(";");
    const linha = [
      "2026-08-10", "Pergunta longa", "Opcao 1", "Opcao 2", "Opcao 3",
      "Opcao 4", "Opcao 5", "Opcao 6", "F", "hard",
    ].join(";");
    const csv = [cabecalho, linha].join("\r\n");
    const draft = parseWagerImportCsv(csv).valid[0].draft;
    expect(draft.options).toHaveLength(6);
    expect(draft.correctOption).toBe("F");
    expect(options).toHaveLength(6);
  });
});