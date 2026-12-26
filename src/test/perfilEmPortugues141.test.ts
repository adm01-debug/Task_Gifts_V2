import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

describe("E141 — Perfil com nomes comuns", () => {
  const perfil = ler("src/pages/Profile.tsx");
  const avatar = ler("src/components/ProfileAvatarSection.tsx");
  const linha = ler("src/components/profile/ProfileActivityTimeline.tsx");
  const conquistas = ler("src/components/profile/ProfileAchievements.tsx");

  it("os números do perfil usam Sequência, Moedas e Missões", () => {
    expect(perfil).toContain('label: "Sequência atual"');
    expect(perfil).toContain('label: "Moedas"');
    expect(perfil).toContain('label: "Missões"');
    expect(perfil).toContain("Melhor sequência");
    expect(perfil).not.toContain("Streak atual");
    expect(perfil).not.toContain('label: "Coins"');
  });

  it("a área de avatar fala em Avatar, Personalizar e Ver próximos", () => {
    expect(avatar).toContain("Escolha como você aparece para os colegas");
    expect(avatar).toContain("Ver próximos");
    expect(avatar).toContain("{totalItems} itens");
    expect(avatar).toContain(">Coleção</span>");
    expect(avatar).not.toMatch(/Laboratório de avatar|visual tática|Ver roadmap|Sincronizado/);
  });

  it("a timeline descreve as atividades sem metáfora militar", () => {
    for (const rotulo of [
      "XP recebido",
      "Subiu de nível",
      "Missão concluída",
      "Elogio recebido",
      "Elogio enviado",
      "Sequência atualizada",
      "Moedas recebidas",
      "Moedas gastas",
    ]) {
      expect(linha).toContain(`label: "${rotulo}"`);
    }
    expect(linha).toContain("Suas atividades recentes");
    expect(linha).toContain("Ver tudo");
    expect(linha).not.toContain("Histórico de elite");
    expect(linha).not.toContain("Log de operações");
  });

  it("o bloco de conquistas do perfil fala em Conquistas e Desbloqueadas", () => {
    expect(conquistas).toContain("Conquistas");
    expect(conquistas).toContain("Desbloqueadas");
    expect(conquistas).toContain("Ver todas as conquistas");
    expect(conquistas).not.toMatch(/Arsenal de|feitos táticos|missão confidencial|arsenal completo/);
  });
});
