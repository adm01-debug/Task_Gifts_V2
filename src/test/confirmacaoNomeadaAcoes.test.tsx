import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function arquivos(dir: string, out: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) arquivos(p, out);
    else if (/\.(ts|tsx)$/.test(nome) && !/\.test\.(ts|tsx)$/.test(nome)) out.push(p);
  }
  return out;
}

const PERIGOSOS = [
  "window.confirm(",
  "= confirm(",
  "!confirm(",
  "if (confirm(",
];

describe("ações destrutivas usam o diálogo nomeado, não o popup do navegador", () => {
  it("nenhum arquivo de src chama confirm() nativo", () => {
    const infratores = arquivos(join(process.cwd(), "src"))
      .filter((p) => !p.includes(join("src", "components", "ConfirmDialog.tsx")))
      .filter((p) => PERIGOSOS.some((chamada) => readFileSync(p, "utf8").includes(chamada)));
    expect(infratores).toEqual([]);
  });

  it("as telas de exclusão montam o ConfirmDialog", () => {
    const raiz = join(process.cwd(), "src");
    const telas = [
      "components/webhooks/EditWebhookDialog.tsx",
      "components/campaigns/CampaignTeamsPanel.tsx",
      "components/campaigns/CampaignImportHistory.tsx",
      "pages/IncidentMetrics.tsx",
      "pages/WebhookSubscriptionDetail.tsx",
      "pages/SalesCampaignDetail.tsx",
    ];
    for (const tela of telas) {
      const fonte = readFileSync(join(raiz, tela), "utf8");
      expect(fonte, tela).toContain('from "@/components/ConfirmDialog"');
      expect(fonte, tela).toContain("<ConfirmDialog");
    }
  });
});
