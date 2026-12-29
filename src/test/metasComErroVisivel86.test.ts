import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const hooks = readFileSync(resolve(__dirname, "../hooks/useGoals.ts"), "utf8");

describe("mutação de meta avisa quando falha", () => {
  it("criar, atualizar e remover meta mantêm o aviso de erro", () => {
    expect(hooks).toContain('toast({ title: "Erro ao criar meta", variant: "destructive" })');
    expect(hooks).toContain('toast({ title: "Erro ao atualizar meta", variant: "destructive" })');
    expect(hooks).toContain('toast({ title: "Erro ao remover a meta", variant: "destructive" })');
  });

  it("key result e progresso também avisam: clicar sem retorno era o defeito da etapa 86", () => {
    expect(hooks).toContain('toast({ title: "Erro ao adicionar Key Result", variant: "destructive" })');
    expect(hooks).toContain('toast({ title: "Erro ao atualizar o progresso", variant: "destructive" })');
  });
});
