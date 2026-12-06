import { describe, expect, it } from "vitest";
import {
  META_SUS,
  PERGUNTAS_SUS,
  faixaSus,
  rotuloSUS,
  sus,
  susDaResposta,
  susMedio,
} from "@/lib/sus";

describe("etapa 187 - SUS (System Usability Scale)", () => {
  it("todas as notas 5 nas impares e 1 nas pares da 100", () => {
    expect(sus([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100);
  });

  it("todas as notas 1 nas impares e 5 nas pares da 0", () => {
    expect(sus([1, 5, 1, 5, 1, 5, 1, 5, 1, 5])).toBe(0);
  });

  it("respostas neutras (3 em tudo) dao 50", () => {
    expect(sus(Array(10).fill(3))).toBe(50);
  });

  it("exemplo classico: 4,2,4,2,4,2,4,2,4,2 -> 75", () => {
    expect(sus([4, 2, 4, 2, 4, 2, 4, 2, 4, 2])).toBe(75);
  });

  it("recusa incompleto, fora da escala e nao numerico", () => {
    expect(sus([5, 1, 5])).toBeNull();
    expect(sus([5, 1, 5, 1, 5, 1, 5, 1, 5, 9])).toBeNull();
    expect(sus([5, 1, 5, 1, 5, 1, 5, 1, 5, 0])).toBeNull();
    expect(sus([])).toBeNull();
  });

  it("classifica as faixas pela media de mercado", () => {
    expect(faixaSus(60)).toBe("ruim");
    expect(faixaSus(META_SUS)).toBe("aceitavel");
    expect(faixaSus(82)).toBe("bom");
    expect(faixaSus(95)).toBe("excelente");
  });

  it("extrai as notas pelo id das perguntas na ordem oficial", () => {
    const ids = Array.from({ length: 10 }, (_, i) => `q${i + 1}`);
    const answers = Object.fromEntries(ids.map((id, i) => [id, i % 2 === 0 ? 5 : 1]));
    expect(susDaResposta(answers, ids)).toBe(100);
    // Resposta em texto (como o formulario manda) tambem vale.
    expect(susDaResposta({ ...answers, q1: "5" }, ids)).toBe(100);
  });

  it("resposta com pergunta faltando nao vira score", () => {
    const ids = Array.from({ length: 10 }, (_, i) => `q${i + 1}`);
    const answers = Object.fromEntries(ids.slice(0, 9).map((id) => [id, 4]));
    expect(susDaResposta(answers, ids)).toBeNull();
  });

  it("media so aparece com o minimo de respostas por segmento", () => {
    expect(susMedio([80, 70, 60])).toBeNull();
    const grupo = susMedio([80, 70, 60, 50, 65]);
    expect(grupo).toEqual({ score: 65, respostas: 5, faixa: "ruim" });
  });

  it("rotulo mostra a meta de mercado para comparacao", () => {
    expect(rotuloSUS(72)).toContain("aceitavel");
    expect(rotuloSUS(72)).toContain("68");
  });

  it("as 10 perguntas oficiais existem e nao repetem", () => {
    expect(PERGUNTAS_SUS).toHaveLength(10);
    expect(new Set(PERGUNTAS_SUS).size).toBe(10);
  });
});
