import { describe, expect, it, vi } from "vitest";
import { parseCampaignResultFile, OperacaoCancelada } from "@/lib/campaignImport";

function csvComLinhas(quantidade: number): File {
  const linhas = ["email;valor;data;referencia"];
  for (let i = 0; i < quantidade; i += 1) {
    linhas.push(`vendedor${i}@empresa.com;1,00;01/07/2026;PED-${i}`);
  }
  return new File([linhas.join("\n")], "vendas.csv", { type: "text/csv" });
}

describe("progresso da importacao de campanhas (etapa 69)", () => {
  it("informa a contagem crescente e termina no total de linhas", async () => {
    const vistos: number[] = [];
    const result = await parseCampaignResultFile(csvComLinhas(800), {
      onProgress: (p) => vistos.push(p.feitas),
    });

    expect(result.rows).toHaveLength(800);
    expect(vistos[0]).toBe(200);
    expect(vistos[vistos.length - 1]).toBe(800);
    expect(vistos).toEqual([...vistos].sort((a, b) => a - b));
  });

  it("para assim que o usuario cancela", async () => {
    let lote = 0;
    const arquivo = csvComLinhas(800);
    await expect(
      parseCampaignResultFile(arquivo, {
        cancelado: () => lote >= 1,
        onProgress: () => {
          lote += 1;
        },
      }),
    ).rejects.toBeInstanceOf(OperacaoCancelada);
    expect(lote).toBe(1);
  });

  it("mantem deduplicacao e numeracao das linhas em lotes", async () => {
    const linhas = ["email;valor;data;referencia"];
    for (let i = 0; i < 250; i += 1) linhas.push(`vendedor${i % 200}@empresa.com;1,00;01/07/2026;PED-${i % 200}`);
    const arquivo = new File([linhas.join("\n")], "repetidas.csv", { type: "text/csv" });

    const result = await parseCampaignResultFile(arquivo);
    const duplicadas = result.rows.filter((r) => r.issue === "duplicate");

    expect(result.rows).toHaveLength(250);
    expect(result.rows.map((r) => r.rowNumber)).toEqual(
      Array.from({ length: 250 }, (_, i) => i + 1),
    );
    expect(duplicadas).toHaveLength(50);
    expect(result.validRows).toBe(200);
  });
});
