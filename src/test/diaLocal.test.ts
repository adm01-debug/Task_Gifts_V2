import { afterEach, describe, expect, it, vi } from "vitest";

import { diaAnterior, diaLocal, diaSeguinte, inicioDoDia, tempoAteViradaDoDia } from "@/lib/diaLocal";

describe("dia local em America/Sao_Paulo", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("às 22h locais o dia ainda é o dia corrente, não o dia UTC seguinte", () => {
    // 2026-12-02T22:30 em São Paulo = 2026-12-03T01:30Z
    const instante = new Date("2026-12-03T01:30:00Z");
    expect(instante.toISOString().split("T")[0]).toBe("2026-12-03"); // o jeito antigo
    expect(diaLocal(instante)).toBe("2026-12-02"); // o jeito certo
  });

  it("à meia-noite e meia local o dia já virou", () => {
    const instante = new Date("2026-12-03T03:30:00Z"); // 00:30 em São Paulo
    expect(diaLocal(instante)).toBe("2026-12-03");
  });

  it("dia seguinte e anterior cruzam a virada de mês", () => {
    const instante = new Date("2026-12-01T12:00:00Z");
    expect(diaAnterior(instante)).toBe("2026-11-30");
    expect(diaSeguinte(instante)).toBe("2026-12-02");
  });

  it("início do dia leva o offset explícito, para não depender do fuso da conexão", () => {
    expect(inicioDoDia("2026-12-02")).toBe("2026-12-02T00:00:00-03:00");
    expect(new Date(inicioDoDia("2026-12-02")).toISOString()).toBe("2026-12-02T03:00:00.000Z");
  });
});

describe("tempoAteViradaDoDia", () => {
  it("conta as horas que faltam para a virada em Sao Paulo, nao no fuso da maquina", () => {
    // 2026-12-02T20:00:00Z = 17:00 em Sao Paulo -> faltam 7h
    expect(tempoAteViradaDoDia(new Date("2026-12-02T20:00:00Z"))).toBe("7H 00M");
  });

  it("acima de 1h o valor diminui a cada minuto", () => {
    expect(tempoAteViradaDoDia(new Date("2026-12-02T20:01:00Z"))).toBe("6H 59M");
    expect(tempoAteViradaDoDia(new Date("2026-12-02T20:02:00Z"))).toBe("6H 58M");
  });

  it("mostra minutos na ultima hora do dia", () => {
    // 2026-12-03T02:47:00Z = 23:47 em Sao Paulo -> faltam 13min
    expect(tempoAteViradaDoDia(new Date("2026-12-03T02:47:00Z"))).toBe("13M");
  });

  it("nao congela: dois instantes diferentes dao resultados diferentes", () => {
    const cedo = tempoAteViradaDoDia(new Date("2026-12-02T12:00:00Z"));
    const tarde = tempoAteViradaDoDia(new Date("2026-12-02T20:00:00Z"));
    expect(cedo).not.toBe(tarde);
  });

  it("nao devolve valor negativo", () => {
    const valor = tempoAteViradaDoDia(new Date("2026-12-03T02:59:59Z"));
    expect(valor.startsWith("-")).toBe(false);
  });
});
