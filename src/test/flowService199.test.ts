import { describe, it, expect, vi, beforeEach } from "vitest";

const inserir = vi.hoisted(() => vi.fn((_linha: unknown) => Promise.resolve({ error: null })));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert: inserir }) },
}));

import {
  MINIMO_PARA_FUNIL,
  perdasDeEnvioDoFunil,
  registrarFaseDoFluxo,
  resumirFunil,
  zerarPerdasDoFunil,
} from "@/services/flowService";

const em = (segundos: number) => new Date(Date.UTC(2026, 11, 6, 12, 0, 0) + segundos * 1000).toISOString();

describe("funil de fluxos (etapa 199)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    zerarPerdasDoFunil();
  });

  it("calcula conclusao e taxa de erro sobre os iniciados", () => {
    const linhas = [
      ...Array.from({ length: 8 }, (_, i) => ({ flow: "resgate", phase: "flow_start", session_id: `s${i}`, occurred_at: em(i) })),
      ...Array.from({ length: 6 }, (_, i) => ({ flow: "resgate", phase: "flow_done", session_id: `s${i}`, occurred_at: em(i + 20) })),
      { flow: "resgate", phase: "flow_error", session_id: "s7", occurred_at: em(30) },
    ];

    const resgate = resumirFunil(linhas).find((r) => r.fluxo === "resgate")!;
    expect(resgate.iniciados).toBe(8);
    expect(resgate.concluidos).toBe(6);
    expect(resgate.conclusao).toBe(75);
    expect(resgate.taxaDeErro).toBe(13);
  });

  it("mediana de tempo usa o primeiro start e o primeiro done da mesma sessao", () => {
    const linhas = [];
    // sessao a: 20s; sessao b: 40s; sessao c: 60s; d: 10s; e: 30s
    const duracoes = [20, 40, 60, 10, 30];
    duracoes.forEach((d, i) => {
      linhas.push({ flow: "ponto", phase: "flow_start", session_id: `s${i}`, occurred_at: em(0) });
      linhas.push({ flow: "ponto", phase: "flow_done", session_id: `s${i}`, occurred_at: em(d) });
    });
    // done repetido da sessao 0 nao pode virar um segundo par
    linhas.push({ flow: "ponto", phase: "flow_done", session_id: "s0", occurred_at: em(999) });

    const ponto = resumirFunil(linhas).find((r) => r.fluxo === "ponto")!;
    expect(ponto.medianaSegundos).toBe(30);
    expect(ponto.concluidos).toBe(6);
  });

  it("amostra pequena vira null em vez de porcentagem enganosa", () => {
    const linhas = Array.from({ length: MINIMO_PARA_FUNIL - 1 }, (_, i) => ({
      flow: "kudos",
      phase: "flow_start",
      session_id: `s${i}`,
      occurred_at: em(i),
    }));

    const kudos = resumirFunil(linhas).find((r) => r.fluxo === "kudos")!;
    expect(kudos.conclusao).toBeNull();
    expect(kudos.taxaDeErro).toBeNull();
    expect(kudos.medianaSegundos).toBeNull();
    expect(resumirFunil([])).toHaveLength(5);
  });

  it("falha de envio e contada, nao engolida", async () => {
    inserir.mockRejectedValueOnce(new Error("offline"));

    const ok = await registrarFaseDoFluxo({ flow: "resgate", phase: "flow_start" });

    expect(ok).toBe(false);
    expect(perdasDeEnvioDoFunil()).toBe(1);
  });

  it("registra a fase com sessao e viewport, sem dado pessoal", async () => {
    await registrarFaseDoFluxo({ flow: "resgate", phase: "flow_step", step: "confirmar" });

    const enviado = inserir.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(enviado).toMatchObject({ flow: "resgate", phase: "flow_step", step: "confirmar" });
    expect(enviado).toHaveProperty("session_id");
    expect(enviado).toHaveProperty("viewport");
    expect(enviado).not.toHaveProperty("user_id");
    expect(enviado).not.toHaveProperty("email");
  });
});
