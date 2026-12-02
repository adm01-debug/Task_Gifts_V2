import { afterEach, describe, expect, it, vi } from "vitest";

import { diaAnterior, diaLocal, diaSeguinte, inicioDoDia } from "@/lib/diaLocal";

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
