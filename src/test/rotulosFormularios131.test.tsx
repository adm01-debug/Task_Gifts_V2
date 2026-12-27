import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

describe("Rótulo visível nos formulários (etapa 131)", () => {
  it("os quatro arquivos do aceite têm Label ou aria-label(ledby)", () => {
    for (const p of [
      "src/components/GoalsWidget.tsx",
      "src/components/AnnouncementsBoard.tsx",
      "src/components/quest-builder/QuestStepEditor.tsx",
      "src/components/security/SecurityNotificationsToggle.tsx",
    ]) {
      const s = ler(p);
      expect(s.includes("<Label") || /aria-label(ledby)?=/.test(s), p).toBe(true);
    }
  });

  it("o formulário de meta não deixa nenhum campo sem nome", () => {
    const s = ler("src/components/GoalsWidget.tsx");
    for (const id of ["nova-meta-titulo", "nova-meta-descricao", "nova-meta-tipo", "nova-meta-prioridade", "nova-meta-prazo"]) {
      expect(s, id).toContain(`htmlFor="${id}"`);
      expect(s, id).toContain(`id="${id}"`);
    }
  });

  it("o anúncio novo pede título, categoria e conteúdo por rótulo", () => {
    const s = ler("src/components/AnnouncementsBoard.tsx");
    for (const id of ["novo-anuncio-titulo", "novo-anuncio-categoria", "novo-anuncio-conteudo"]) {
      expect(s, id).toContain(`htmlFor="${id}"`);
      expect(s, id).toContain(`id="${id}"`);
    }
  });

  it("os 4 interruptores de segurança apontam para o texto que já os descreve", () => {
    const s = ler("src/components/security/SecurityNotificationsToggle.tsx");
    for (let i = 0; i < 4; i += 1) {
      expect(s).toContain(`id="pref-${i}"`);
      expect(s).toContain(`aria-labelledby="pref-${i}"`);
    }
  });

  it("o campo de comentário tem nome mesmo quando o texto de exemplo some", () => {
    expect(ler("src/components/ActivityComments.tsx")).toContain('aria-label="Escreva um comentário"');
  });

  it("clicar no rótulo leva o foco ao campo", () => {
    render(
      <div>
        <Label htmlFor="campo-teste">Título da meta *</Label>
        <Input id="campo-teste" />
      </div>,
    );
    const campo = screen.getByLabelText("Título da meta *");
    expect(campo.id).toBe("campo-teste");
  });
});
