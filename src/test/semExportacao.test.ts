import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * GUARD: nenhuma informação sai do sistema (regra do dono). Relatório é visto na
 * tela. Só estes arquivos podem gerar download, e nenhum leva dado do sistema.
 * Entrada nova aqui exige autorização escrita do dono.
 */
const SAIDAS_PERMITIDAS: Record<string, string> = {
  "components/auth/TwoFactorSetup.tsx": "códigos de recuperação do 2FA da própria pessoa",
  "components/campaigns/CampaignImportDialog.tsx": "planilha-modelo vazia da importação",
  "components/wager/WagerBulkImportDialog.tsx": "modelo vazio e linhas recusadas do arquivo que a própria pessoa enviou",
};

const GERA_ARQUIVO = /createObjectURL\(|\.download\s*=[^=]|\.save\(\s*[`'"]|window\.print\(/;
const RAIZ = join(process.cwd(), "src");

function arquivos(pasta: string): string[] {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((item) => {
    const caminho = join(pasta, item.name);
    if (item.isDirectory()) return ["__tests__", "test", "stories"].includes(item.name) ? [] : arquivos(caminho);
    return /\.tsx?$/.test(item.name) && !/\.test\./.test(item.name) ? [caminho] : [];
  });
}

describe("nenhuma informação sai do sistema", () => {
  const geradores = arquivos(RAIZ)
    .filter((f) => GERA_ARQUIVO.test(readFileSync(f, "utf-8")))
    .map((f) => relative(RAIZ, f).replace(/\\/g, "/"))
    .sort();

  it("só os arquivos permitidos geram download", () => {
    expect(geradores.filter((f) => !(f in SAIDAS_PERMITIDAS))).toEqual([]);
  });

  it("a lista de exceções não guarda entrada que já não existe", () => {
    expect(Object.keys(SAIDAS_PERMITIDAS).filter((f) => !geradores.includes(f))).toEqual([]);
  });
});
