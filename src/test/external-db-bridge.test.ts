import { describe, expect, it, vi } from "vitest";

// A15: este arquivo reimplementava as funções dentro do próprio teste, então
// passava mesmo se a página quebrasse. Agora importa o código real de
// `AdminTelemetria` (helpers puros exportados) e exercita só o que existe lá.

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));
const { formatDuration, formatTime, getTimeThreshold } = await import(
  "@/pages/AdminTelemetria"
);

describe("formatDuration", () => {
  it("mantem milissegundos abaixo de 1s", () => {
    expect(formatDuration(0)).toBe("0ms");
    expect(formatDuration(999)).toBe("999ms");
  });

  it("converte para segundos a partir de 1s com uma casa", () => {
    expect(formatDuration(1000)).toBe("1.0s");
    expect(formatDuration(1500)).toBe("1.5s");
    expect(formatDuration(12345)).toBe("12.3s");
  });
});

describe("formatTime", () => {
  it("formata em pt-BR com dia, mes e hora", () => {
    const saida = formatTime("2026-03-23T10:00:00Z");
    expect(saida).toMatch(/\d{2}\/\d{2}/);
    expect(saida).toMatch(/\d{2}:\d{2}:\d{2}/);
  });
});

describe("getTimeThreshold", () => {
  it.each([
    ["1h", 3600000],
    ["6h", 21600000],
    ["24h", 86400000],
    ["7d", 604800000],
  ] as const)("%s fica no passado correspondente", (filtro, ms) => {
    const diferenca = Date.now() - new Date(getTimeThreshold(filtro)).getTime();
    expect(Math.abs(diferenca - ms)).toBeLessThan(5000);
  });

  it("custom usa a data inicial fornecida", () => {
    const d = new Date("2026-01-15T00:00:00Z");
    expect(getTimeThreshold("custom", d)).toBe(d.toISOString());
  });

  it("custom sem data cai no padrao de 24h", () => {
    const diferenca = Date.now() - new Date(getTimeThreshold("custom")).getTime();
    expect(Math.abs(diferenca - 86400000)).toBeLessThan(5000);
  });
});
