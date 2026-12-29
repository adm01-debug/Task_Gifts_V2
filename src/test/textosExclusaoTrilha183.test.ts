import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// E183: com a trilha de exclusões ligada, nenhuma tela pode prometer que a
// exclusão é irreversível. As exceções ficam listadas aqui de propósito.
const PERMITIDOS = new Set([
  "src/stories/overlays/Modals.stories.tsx", // story de exemplo, sem dado real
  "src/test/confirmDialogTexto.test.tsx", // exercita o componente de diálogo
  "src/test/textosExclusaoTrilha183.test.ts", // este próprio arquivo
]);

function varrer(dir: string, achados: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      varrer(caminho, achados);
    } else if (/\.(ts|tsx)$/.test(nome)) {
      const rel = caminho.replace(/\\/g, "/");
      if (PERMITIDOS.has(rel)) continue;
      if (readFileSync(caminho, "utf8").includes("não pode ser desfeita")) achados.push(rel);
    }
  }
  return achados;
}

describe("textos de exclusão (E183)", () => {
  it("nenhuma tela afirma que a exclusão não pode ser desfeita", () => {
    expect(varrer("src")).toEqual([]);
  });

  it("as telas de dados apontam para a restauração", () => {
    const telas = [
      "src/components/shop-admin/RewardsManager.tsx",
      "src/components/admin/departments/DepartmentDialogs.tsx",
      "src/components/admin/IpWhitelistManager.tsx",
      "src/components/ProfileKudosSection.tsx",
      "src/components/security/RateLimitRulesPanel.tsx",
      "src/pages/QuizAdmin.tsx",
    ];
    for (const tela of telas) {
      expect(readFileSync(tela, "utf8"), tela).toContain("Registros excluídos");
    }
  });

  it("passkey, que é credencial, não promete restauração", () => {
    const s = readFileSync("src/components/security/PasskeysPanel.tsx", "utf8");
    expect(s).toContain("não volta");
    expect(s).not.toContain("pode restaurar");
  });
});
