import { describe, it, expect, vi, beforeEach } from "vitest";

const consultas: { filtros: Record<string, unknown>; ordem?: unknown }[] = [];
const resposta = { dados: [] as unknown[], erro: null as unknown };

function encadeavel() {
  const filtros: Record<string, unknown> = {};
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.eq = (campo: string, valor: unknown) => {
    filtros[campo] = valor;
    return q;
  };
  q.in = () => q;
  q.gte = (campo: string, valor: unknown) => {
    filtros[campo] = valor;
    return q;
  };
  q.order = (campo: string, opcoes: unknown) => {
    consultas.push({ filtros, ordem: { campo, opcoes } });
    return q;
  };
  q.maybeSingle = () => Promise.resolve({ data: null, error: null });
  q.single = () => Promise.resolve({ data: null, error: null });
  q.then = (ok: (v: unknown) => void) =>
    Promise.resolve({ data: resposta.dados, error: resposta.erro }).then(ok);
  return q;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => encadeavel() },
}));

import { missionsService } from "@/services/missionsService";

describe("missionsService.getUserProgress", () => {
  beforeEach(() => {
    consultas.length = 0;
    resposta.dados = [];
    resposta.erro = null;
  });

  it("ordena por period_start para a linha do periodo atual vencer no Map", async () => {
    await missionsService.getUserProgress("u1", ["m1"]);
    const ultima = consultas[consultas.length - 1];
    expect(ultima?.ordem).toEqual({ campo: "period_start", opcoes: { ascending: true } });
  });

  it("nao consulta quando nao ha missoes", async () => {
    await expect(missionsService.getUserProgress("u1", [])).resolves.toEqual([]);
    expect(consultas).toHaveLength(0);
  });
});
