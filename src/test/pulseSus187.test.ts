import { beforeEach, describe, expect, it, vi } from "vitest";
import { PERGUNTAS_SUS } from "@/lib/sus";

/** Etapa 187: o painel so mostra SUS quando o service reconhece a pesquisa. */
const estado = vi.hoisted(() => ({ survey: null as unknown, responses: [] as unknown[] }));

vi.mock("@/integrations/supabase/client", () => {
  const builder = (tabela: string) => {
    const b: Record<string, unknown> = {};
    const encadeia = () => b;
    for (const metodo of ["select", "eq", "lte", "gte", "order", "limit"]) b[metodo] = encadeia;
    b.maybeSingle = async () => ({ data: tabela === "pulse_surveys" ? estado.survey : null, error: null });
    b.then = (resolve: (v: unknown) => unknown) =>
      Promise.resolve({ data: tabela === "pulse_responses" ? estado.responses : [], error: null }).then(resolve);
    return b;
  };
  const rpc = async () => ({
    data: (estado.responses as { answers: unknown }[]).map((r) => r.answers),
    error: null,
  });
  return { supabase: { from: (tabela: string) => builder(tabela), rpc } };
});

async function analyticsDe(perguntas: { id: string; question: string }[], respostas: number[][]) {
  estado.survey = { questions: perguntas.map((p) => ({ ...p, type: "rating", required: true })) };
  estado.responses = respostas.map((notas, i) => ({
    id: `r${i}`,
    answers: Object.fromEntries(perguntas.map((p, j) => [p.id, notas[j]])),
  }));
  const { pulseSurveysService } = await import("@/services/pulseSurveysService");
  return pulseSurveysService.getSurveyAnalytics("survey-1");
}

const ids = PERGUNTAS_SUS.map((p, i) => ({ id: `q${i + 1}`, question: p }));

describe("etapa 187 - SUS no motor de Pulse", () => {
  beforeEach(() => {
    estado.survey = null;
    estado.responses = [];
    vi.resetModules();
  });

  it("reconhece a pesquisa SUS e calcula o score de cada resposta", async () => {
    const r = await analyticsDe(ids, [
      [5, 1, 5, 1, 5, 1, 5, 1, 5, 1],
      [1, 5, 1, 5, 1, 5, 1, 5, 1, 5],
    ]);
    expect(r.sus_scores).toEqual([100, 0]);
  });

  it("pesquisa comum nao ganha score SUS", async () => {
    const r = await analyticsDe(
      [{ id: "a", question: "Como voce esta hoje?" }, { id: "b", question: "Sugestoes?" }],
      [[4, 3]],
    );
    expect(r.sus_scores).toBeUndefined();
  });

  it("resposta incompleta e descartada, nao vira zero", async () => {
    const r = await analyticsDe(ids, [
      [5, 1, 5, 1, 5, 1, 5, 1, 5, 1],
      [5, 1, 5, 1, 5],
    ]);
    expect(r.sus_scores).toEqual([100]);
  });
});
