import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

describe("E139 — Loja e quiz falam em linguagem simples", () => {
  const shop = ler("src/pages/Shop.tsx");
  const quiz = ler("src/pages/DailyQuiz.tsx");

  it("a aba de prêmios não usa jargão de sistema", () => {
    expect(shop).toContain("Prêmios");
    expect(shop).not.toContain("Recursos disponíveis");
    expect(shop).not.toContain("Módulos indisponíveis");
    expect(shop).not.toContain("inventário completo");
  });

  it("o nível aparece como 'Nível n' sem grifo de elite", () => {
    expect(shop).toContain("Nível {userLevel}");
    expect(shop).not.toMatch(/NÍVEL ELITE|`NÍVEL /);
  });

  it("o resumo do resgate usa Preço e Saldo depois do resgate", () => {
    expect(shop).toContain(">Preço</span>");
    expect(shop).toContain(">Saldo depois do resgate</span>");
    expect(shop).not.toContain("Custo operacional");
    expect(shop).not.toContain("Saldo remanescente");
  });

  it("o botão de voltar só aparece fora da categoria Todos", () => {
    expect(shop).toContain('activeCategory !== "all" ? { label: "Ver todos os prêmios"');
  });

  it("o quiz explica as regras sem termos de sistema", () => {
    expect(quiz).toContain("Cartas que viram");
    expect(quiz).toContain("Sequência de acertos vale bônus");
    expect(quiz).toContain("Tempo por pergunta e pontos de segurança");
    expect(quiz).not.toMatch(/flip interativas|streak para/);
  });

  it("modo sem perguntas diz que está indisponível hoje", () => {
    expect(quiz).not.toContain("Cadastre perguntas");
    expect(quiz.match(/Indisponível hoje/g)).toHaveLength(2);
  });
});
