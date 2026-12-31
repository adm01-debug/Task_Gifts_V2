import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// E183: nenhuma tela do sistema exporta relatório. A regra do dono é que a
// pessoa use a tela; arquivo baixado (CSV, Excel ou PDF) escapa do controle de
// acesso e da trilha de auditoria. Modelo em branco de importação não é
// exportação (ver MODELOS_PERMITIDOS).

const RAIZ = join(__dirname, "..");

/** Arquivos que ainda podem gerar download: entrada de dado, não relatório. */
const MODELOS_PERMITIDOS = new Set([
  "lib/modeloImportacao.ts",
  "lib/campaignImport.ts",
  // O texto diz quais formatos sao ACEITOS na entrada; nao exporta nada.
  "components/campaigns/CampaignImportDialog.tsx",
]);

/** O que caracteriza um relatório sendo baixado. */
const MARCAS_DE_EXPORTACAO = [
  /jspdf/i,
  /jspdf-autotable/i,
  /autoTable\s*\(/,
  /doc\.save\s*\(/,
  /\bXLSX\b/,
  /writeFile\s*\(/,
  /\.pdf["'`]/,
  // Download feito na mao, sem biblioteca, e o "salvar como PDF" do navegador.
  /createObjectURL\s*\(/,
  /\.download\s*=/,
  /window\.print\s*\(/,
  // Gerador de arquivo de relatorio: nome "build...Csv" e o sinal mais comum.
  /\bbuild\w*Csv\b/,
];

function arquivosDe(dir: string): string[] {
  const saida: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      saida.push(...arquivosDe(caminho));
      continue;
    }
    if (!/\.(ts|tsx)$/.test(nome) || /\.(test|spec)\.(ts|tsx)$/.test(nome)) continue;
    saida.push(caminho);
  }
  return saida;
}

const origem = arquivosDe(RAIZ).filter((caminho) => !caminho.split(/[\\/]/).includes("test"));

describe("E183: sem exportacao de relatorio", () => {
  it("nenhum arquivo de src gera PDF, Excel ou planilha de relatorio", () => {
    const infratores = origem
      .map((caminho) => {
        const relativo = caminho.slice(RAIZ.length + 1).split("\\").join("/");
        const conteudo = readFileSync(caminho, "utf8");
        const marca = MARCAS_DE_EXPORTACAO.find((re) => re.test(conteudo));
        return { relativo, marca: marca?.source ?? null };
      })
      .filter(({ relativo, marca }) => marca && !MODELOS_PERMITIDOS.has(relativo));

    expect(infratores).toEqual([]);
  });

  it("o baixador de modelo continua existindo para importacao", () => {
    const modelo = readFileSync(join(RAIZ, "lib/modeloImportacao.ts"), "utf8");
    expect(modelo).toContain("export function baixarModelo");
  });
});
