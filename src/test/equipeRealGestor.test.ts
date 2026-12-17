import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * O painel "Competências da Equipe" chamava `getTopByLevel(20)` e exibia os 20
 * maiores níveis da organização inteira como se fossem os liderados do gestor.
 * A fonte correta é `team_members` cruzada com os perfis.
 */
describe("equipe real do gestor (TeamCompetencyDashboard)", () => {
  const fonte = readFileSync(
    resolve(process.cwd(), "src/components/manager/TeamCompetencyDashboard.tsx"),
    "utf8",
  );

  it("não usa o ranking global de níveis como fonte da equipe", () => {
    expect(fonte).not.toMatch(/queryFn:\s*\(\)\s*=>\s*profilesService\.getTopByLevel/);
  });

  it("monta a equipe a partir de team_members", () => {
    expect(fonte).toContain("useAllTeamMembers");
    expect(fonte).toContain("membro.user_id");
  });
});
