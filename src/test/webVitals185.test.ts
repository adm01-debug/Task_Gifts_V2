import { beforeEach, describe, expect, it } from "vitest";
import {
  METAS,
  classificar,
  eventoDeVital,
  iniciarWebVitals,
  informarRotaAtualDeVitals,
  lerEntradas,
  reiniciarVitals,
  segmentoDeViewport,
  valorArredondado,
} from "@/lib/webVitals";
import { eventosNaFila, limparEventos } from "@/lib/trackEventos";

function entrada(extra: Record<string, unknown>): PerformanceEntry {
  return { startTime: 0, duration: 0, entryType: "", name: "", toJSON: () => ({}) , ...extra } as unknown as PerformanceEntry;
}

describe("etapa 185 - Web Vitals por rota", () => {
  beforeEach(() => {
    limparEventos();
    reiniciarVitals();
  });

  it("classifica cada metrica pelas metas do Google", () => {
    expect(classificar("LCP", 2500)).toBe("bom");
    expect(classificar("LCP", 2501)).toBe("precisa-melhorar");
    expect(classificar("LCP", 4000)).toBe("precisa-melhorar");
    expect(classificar("LCP", 4001)).toBe("ruim");
    expect(classificar("INP", 200)).toBe("bom");
    expect(classificar("INP", 410)).toBe("precisa-melhorar");
    expect(classificar("CLS", 0.1)).toBe("bom");
    expect(classificar("CLS", 0.3)).toBe("ruim");
  });

  it("segmenta mobile e desktop pela largura", () => {
    expect(segmentoDeViewport(375)).toBe("mobile");
    expect(segmentoDeViewport(1023)).toBe("mobile");
    expect(segmentoDeViewport(1024)).toBe("desktop");
  });

  it("arredonda tempo em ms inteiro e CLS em 3 casas", () => {
    expect(valorArredondado("LCP", 1234.7)).toBe(1235);
    expect(valorArredondado("CLS", 0.123456)).toBe(0.123);
    expect(valorArredondado("INP", 410.2)).toBe(410);
  });

  it("mapeia nome para rota padrao: id vira :id no evento", () => {
    const evento = eventoDeVital("LCP", 1800, "/trails/9f8e7d6c-1111-4222-8333-444455556666", 390);
    expect(evento.rota).toBe("/trails/:id");
    expect(evento.viewport).toBe("mobile");
    expect(evento.classificacao).toBe("bom");
  });

  it("le LCP da ultima entrada de largest-contentful-paint", () => {
    const lido = lerEntradas("largest-contentful-paint", [entrada({ startTime: 900 }), entrada({ startTime: 2400 })]);
    expect(lido).toEqual({ nome: "LCP", valor: 2400 });
  });

  it("CLS soma apenas deslocamentos sem interacao recente", () => {
    const lido = lerEntradas("layout-shift", [
      entrada({ value: 0.05, hadRecentInput: false }),
      entrada({ value: 0.2, hadRecentInput: true }),
      entrada({ value: 0.03 }),
    ]);
    expect(lido?.nome).toBe("CLS");
    expect(lido?.valor).toBeCloseTo(0.08);
  });

  it("INP pega a maior duracao de evento", () => {
    const lido = lerEntradas("event", [entrada({ duration: 80 }), entrada({ duration: 410 })]);
    expect(lido).toEqual({ nome: "INP", valor: 410 });
  });

  it("TTFB vem do responseStart da navegacao", () => {
    const lido = lerEntradas("navigation", [entrada({ responseStart: 320 })]);
    expect(lido).toEqual({ nome: "TTFB", valor: 320 });
  });

  it("tipo desconhecido nao devolve metrica", () => {
    expect(lerEntradas("paint", [entrada({ startTime: 10 })])).toBeNull();
  });

  it("iniciarWebVitals emite evento vital com a rota atual e o viewport", () => {
    const original = globalThis.PerformanceObserver;
    const callbacks: ((lista: { getEntries: () => PerformanceEntry[] }) => void)[] = [];
    class FakeObserver {
      constructor(cb: (lista: { getEntries: () => PerformanceEntry[] }) => void) {
        callbacks.push(cb);
      }
      observe(opcoes?: { type?: string }) {
        // Guarda o tipo observado para o teste acionar o callback certo.
        tipos.push(opcoes?.type ?? "");
      }
      disconnect() {}
    }
    const tipos: string[] = [];
    // @ts-expect-error stub de teste
    globalThis.PerformanceObserver = FakeObserver;
    try {
      informarRotaAtualDeVitals("/eventos/123e4567-e89b-12d3-a456-426614174000");
      iniciarWebVitals();
      const indiceLcp = tipos.indexOf("largest-contentful-paint");
      expect(indiceLcp).toBeGreaterThanOrEqual(0);
      callbacks[indiceLcp]({ getEntries: () => [entrada({ startTime: 5200, entryType: "largest-contentful-paint" })] });
      const vital = eventosNaFila().find((e) => e.evento === "vital");
      expect(vital?.dados).toMatchObject({ nome: "LCP", valor: 5200, rota: "/eventos/:id", classificacao: "ruim" });
    } finally {
      globalThis.PerformanceObserver = original;
    }
  });

  it("todas as metricas tem meta definida", () => {
    for (const nome of ["LCP", "CLS", "INP", "TTFB"] as const) {
      expect(METAS[nome].bom).toBeGreaterThan(0);
      expect(METAS[nome].aceitavel).toBeGreaterThan(METAS[nome].bom);
    }
    expect(eventosNaFila()).toEqual([]);
  });
});
