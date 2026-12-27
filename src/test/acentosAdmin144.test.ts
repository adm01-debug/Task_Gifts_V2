import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ARQUIVOS = [
  "src/pages/MissoesDepartamentoAdmin.tsx",
  "src/pages/CompetenciasAdmin.tsx",
  "src/components/admin/TarefaPontuacaoManager.tsx",
  "src/components/admin/MensagensColaboradores.tsx",
  "src/hooks/useMissions.ts",
];

const SEM_ACENTO = /Missoes de|missoes (?:diarias|ativas|alimentam)|Nenhuma (?:missao|competencia)|Nova (?:missao|competencia)|Editar (?:missao|competencia)|Salvar alteracoes|Nao foi possivel|Bonus de|valores padrao|Tarefas concluidas|Modulos concluidos|>Icone<|>Titulo<|>Descricao</;

function ler(caminho: string) {
  return readFileSync(resolve(process.cwd(), caminho), "utf8");
}

describe("E144 — acentuação das telas de missões, competências e pontuação", () => {
  it.each(ARQUIVOS)("%s não tem mais texto de tela sem acento", (arquivo) => {
    const linhas = ler(arquivo)
      .split("\n")
      .filter((l) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l));
    const ruins = linhas.filter((l) => SEM_ACENTO.test(l));
    expect(ruins).toEqual([]);
  });

  it("mantém as âncoras acentuadas que o administrador lê", () => {
    expect(ler("src/pages/MissoesDepartamentoAdmin.tsx")).toContain("Missões de departamento");
    expect(ler("src/pages/CompetenciasAdmin.tsx")).toContain('title="Competências"');
    expect(ler("src/components/admin/TarefaPontuacaoManager.tsx")).toContain("Bônus de antecipação (%)");
    expect(ler("src/hooks/useMissions.ts")).toContain("Missão excluída");
  });

  it("não acentuou identificadores nem chaves do banco", () => {
    expect(ler("src/pages/MissoesDepartamentoAdmin.tsx")).toContain("useMissionsForAdmin");
    expect(ler("src/pages/CompetenciasAdmin.tsx")).toContain("useCompetenciesForAdmin");
    expect(ler("src/components/admin/TarefaPontuacaoManager.tsx")).toContain('{ chave: "coins_padrao"');
  });
});
