import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Guard: nenhum exportador de PDF pode importar o jsPDF no topo do arquivo.
 *
 * `AdminTelemetria` era o único ponto do repo com `import jsPDF from "jspdf"`
 * estático — os outros seis usam `import("jspdf")`. Com o import no topo, abrir
 * /admin/telemetria baixava jsPDF + autotable (~358 kB) só para ver os
 * gráficos, mesmo sem clicar em exportar.
 */

const ler = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf8");

const EXPORTADORES = [
  "src/pages/AdminTelemetria.tsx",
  "src/lib/certificatePdf.ts",
  "src/lib/boardStatsPdf.ts",
  "src/lib/nr1Export.ts",
  "src/lib/bossReportPdf.ts",
  "src/lib/sequenceProcedureStatsExport.ts",
];

describe("PDF é carregado sob demanda", () => {
  it("AdminTelemetria carrega jsPDF dentro da função que monta o PDF", () => {
    const fonte = ler("src/pages/AdminTelemetria.tsx");

    expect(fonte).toContain('import("jspdf")');
    expect(fonte).toContain('import("jspdf-autotable")');
  });

  it.each(EXPORTADORES)("%s não importa jspdf no topo", (arquivo) => {
    expect(ler(arquivo)).not.toMatch(/^import .*from "jspdf(-autotable)?";$/m);
  });
});
