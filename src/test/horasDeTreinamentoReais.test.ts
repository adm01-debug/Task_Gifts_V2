import { describe, expect, it } from "vitest";
import {
  MINUTOS_PADRAO_POR_MODULO,
  somarMinutosDeTreinamento,
} from "@/services/engagementReportsService";

/**
 * "Horas de treinamento" era `conclusões × 0,25 h`: todo módulo valia 15 min,
 * então um curso de 2 h e um quiz de 5 min contavam igual. Agora usa a duração
 * cadastrada em `trail_modules.duration_minutes`.
 */
describe("somarMinutosDeTreinamento", () => {
  const duracoes = new Map<string, number | null>([
    ["m1", 120],
    ["m2", 5],
    ["m3", null],
  ]);

  it("usa a duração de cada módulo em vez de um valor fixo", () => {
    const modulos = [{ module_id: "m1" }, { module_id: "m2" }];
    expect(somarMinutosDeTreinamento(modulos, duracoes)).toBe(125);
  });

  it("cai no padrão só para módulo sem duração cadastrada", () => {
    expect(somarMinutosDeTreinamento([{ module_id: "m3" }], duracoes)).toBe(
      MINUTOS_PADRAO_POR_MODULO,
    );
    expect(somarMinutosDeTreinamento([{ module_id: "nao-mapeado" }], duracoes)).toBe(
      MINUTOS_PADRAO_POR_MODULO,
    );
  });

  it("conta cada conclusão, inclusive repetida", () => {
    expect(somarMinutosDeTreinamento(
      [{ module_id: "m2" }, { module_id: "m2" }, { module_id: "m2" }],
      duracoes,
    )).toBe(15);
  });

  it("sem conclusões é zero", () => {
    expect(somarMinutosDeTreinamento([], duracoes)).toBe(0);
  });
});
