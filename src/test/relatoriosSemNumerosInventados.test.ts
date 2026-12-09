import { describe, expect, it } from "vitest";
import { somarMinutosDeTreinamento } from "@/services/engagementReportsService";

/**
 * Guarda as correções numéricas do relatório de engajamento:
 * `totalTrainingHours = conclusões * 0,25 h` (15 min por módulo) e as horas
 * por dia da semana partiam do mesmo valor fixo. Um curso de 2 h e um quiz de
 * 5 min passavam a contar igual.
 */
describe("relatório de engajamento — tempo real", () => {
  it("um módulo longo pesa mais que vários curtos de mesma quantidade", () => {
    const longo = somarMinutosDeTreinamento([{ module_id: "curso" }], new Map([["curso", 120]]));
    const curtos = somarMinutosDeTreinamento(
      [{ module_id: "quiz" }, { module_id: "quiz" }],
      new Map([["quiz", 5]]),
    );
    expect(longo).toBe(120);
    expect(curtos).toBe(10);
    expect(longo).toBeGreaterThan(curtos);
  });
});
