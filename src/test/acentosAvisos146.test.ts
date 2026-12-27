import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ARQUIVOS = [
  "src/pages/NotFound.tsx",
  "src/components/NotificationQuietHoursCard.tsx",
  "src/components/PushNotificationGlobalToggle.tsx",
  "src/services/powerUpService.ts",
  "src/pages/QuestBuilder.tsx",
  "src/components/dashboard/DashboardFooter.tsx",
  "src/lib/campaignImport.ts",
];

const SEM_ACENTO = /Pagina nao|Horario de silencio|horario de Brasilia|Nao foi possivel|nao ha janela|Voce |voce preencheu|nao esta mais|Sem conexao|Versao \{|neste usuario|Operacao cancelada|Valor (?:invalido|nao)|nao possui abas/;

function ler(caminho: string) {
  return readFileSync(resolve(process.cwd(), caminho), "utf8");
}

describe("E146 — acentuação dos avisos, 404 e rodapé", () => {
  it.each(ARQUIVOS)("%s não tem aviso sem acento", (arquivo) => {
    const ruins = ler(arquivo)
      .split("\n")
      .filter((l) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l))
      .filter((l) => SEM_ACENTO.test(l));
    expect(ruins).toEqual([]);
  });

  it("mantém as chaves de texto que vêm do banco em powerUpService", () => {
    const texto = ler("src/services/powerUpService.ts");
    expect(texto).toContain('"ja existe power-up ativo"');
    expect(texto).toContain('"power-up indisponivel"');
    expect(texto).toContain("Você já tem um power-up ativo");
  });

  it("avisa em português correto quando o colaborador sai sem salvar", () => {
    const texto = ler("src/pages/QuestBuilder.tsx");
    expect(texto).toContain("Você tem alterações não salvas");
    expect(texto).toContain("será perdido");
  });
});
