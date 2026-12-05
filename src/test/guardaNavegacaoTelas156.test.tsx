import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 156: telas de admin com edicao em memoria que perdiam o trabalho ao
 * clicar no menu. O contrato e o mesmo padrao ja usado no QuestBuilder e no
 * formulario de webhook: registrar interceptador na guarda de navegacao e
 * confirmar o descarte antes de sair.
 */
const src = (arquivo: string) => readFileSync(path.resolve(process.cwd(), "src", arquivo), "utf8");

describe.each([
  ["LuckyWheelAdmin", "pages/LuckyWheelAdmin.tsx", "isDirty"],
  ["WagerQuestionAdminPage", "pages/WagerQuestionAdminPage.tsx", "budgetDirty"],
])("%s pede confirmacao antes de sair com alteracao nao salva", (_nome, arquivo, estadoSujo) => {
  const fonte = src(arquivo);

  it("registra o interceptador so enquanto ha alteracao", () => {
    expect(fonte).toContain("useNavigationGuardContext()");
    expect(fonte).toMatch(new RegExp(`if \\(!${estadoSujo}\\) return;\\s*\\n\\s*return registrarInterceptador\\(`));
  });

  it("libera a guarda com o dialogo aberto e conclui a navegacao ao descartar", () => {
    expect(fonte).toContain("registrarSaidaPendente(dialogoDescarteAberto)");
    expect(fonte).toContain("continuarNavegacao()");
    expect(fonte).toContain("cancelarNavegacao()");
    expect(fonte).toMatch(/<ConfirmDialog[\s\S]{0,600}?onConfirm=\{descartarESair\}/);
  });

  it("o dialogo diz o que sera perdido e a opcao segura e ficar", () => {
    expect(fonte).toMatch(/title="Sair sem salvar[^"]*\?/);
    expect(fonte).toContain('cancelText="Ficar e salvar"');
  });
});
