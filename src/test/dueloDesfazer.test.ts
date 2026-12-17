import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Etapa 124: o desfazer de recusar/cancelar duelo só vale se o duelo ainda
 * estiver no status que a ação deixou e dentro da janela de desfazer. Caso
 * contrário o service avisa que o duelo mudou — nunca restaura às cegas.
 */
const estado = vi.hoisted(() => ({
  atual: null as null | { id: string; status: string; challenger_id: string; opponent_id: string; updated_at: string },
  erroLeitura: null as null | Error,
  atualizacoes: 0,
  resultadoUpdate: null as null | Record<string, unknown>,
  erroUpdate: null as null | Error,
}));

vi.mock("@/integrations/supabase/client", () => {
  const criarConsulta = (tipo: "select" | "update") => {
    const consulta: Record<string, unknown> = {};
    consulta.select = () => consulta;
    consulta.eq = () => consulta;
    consulta.update = () => criarConsulta("update");
    consulta.maybeSingle = async () => {
      if (tipo === "select") {
        return { data: estado.erroLeitura ? null : estado.atual, error: estado.erroLeitura };
      }
      estado.atualizacoes += 1;
      return { data: estado.resultadoUpdate, error: estado.erroUpdate };
    };
    return consulta;
  };
  return { supabase: { from: () => criarConsulta("select") } };
});

import { duelsService, JANELA_DESFAZER_DUELO_MS } from "@/services/duelsService";

const dueloRecusado = (atualizadoEm: string) => ({
  id: "d1",
  status: "declined",
  challenger_id: "ana",
  opponent_id: "eu",
  updated_at: atualizadoEm,
});

describe("duelsService.restoreDuel", () => {
  beforeEach(() => {
    estado.erroLeitura = null;
    estado.atualizacoes = 0;
    estado.erroUpdate = null;
    estado.resultadoUpdate = {
      id: "d1",
      status: "pending",
      challenger_id: "ana",
      opponent_id: "eu",
      updated_at: new Date().toISOString(),
    };
  });

  it("restaura quando o duelo ainda está recusado e dentro da janela", async () => {
    estado.atual = dueloRecusado(new Date().toISOString());

    const restaurado = await duelsService.restoreDuel("d1", "recusar", "eu");

    expect(restaurado.status).toBe("pending");
    expect(estado.atualizacoes).toBe(1);
  });

  it("avisa que o duelo mudou quando o adversário já agiu, sem gravar nada", async () => {
    estado.atual = { ...dueloRecusado(new Date().toISOString()), status: "cancelled" };

    await expect(duelsService.restoreDuel("d1", "recusar", "eu"))
      .rejects.toThrow("O duelo mudou e não pode ser restaurado.");
    expect(estado.atualizacoes).toBe(0);
  });

  it("avisa que o duelo mudou quando a gravação não encontra mais o status esperado", async () => {
    estado.atual = dueloRecusado(new Date().toISOString());
    estado.resultadoUpdate = null;

    await expect(duelsService.restoreDuel("d1", "recusar", "eu"))
      .rejects.toThrow("O duelo mudou e não pode ser restaurado.");
    expect(estado.atualizacoes).toBe(1);
  });

  it("recusa quando passou da janela de desfazer", async () => {
    estado.atual = dueloRecusado(new Date(Date.now() - JANELA_DESFAZER_DUELO_MS - 5000).toISOString());

    await expect(duelsService.restoreDuel("d1", "recusar", "eu"))
      .rejects.toThrow("Passou do tempo de desfazer");
    expect(estado.atualizacoes).toBe(0);
  });

  it("recusa quando o usuário não participa do duelo", async () => {
    estado.atual = dueloRecusado(new Date().toISOString());

    await expect(duelsService.restoreDuel("d1", "recusar", "estranho"))
      .rejects.toThrow("O duelo mudou e não pode ser restaurado.");
    expect(estado.atualizacoes).toBe(0);
  });
});
