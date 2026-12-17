import { describe, it, expect } from "vitest";
import {
  extrairJson,
  normalizarRespostaModelo,
  montarRecomendacoesHeuristicas,
  type TrilhaDisponivel,
} from "./recomendacoes.ts";
import { TrailRecommendationsResponseSchema } from "../_shared/contracts/trail-recommendations.ts";

const trilha = (id: string, titulo: string, depto: string | null): TrilhaDisponivel => ({
  id,
  title: titulo,
  description: null,
  department_id: depto ? `dept-${depto}` : null,
  estimated_hours: 2,
  xp_reward: 100,
  departments: depto ? { name: depto } : null,
});

describe("trail-recommendations — parsing da resposta do modelo", () => {
  it("extrai o JSON de um bloco markdown", () => {
    const bruto = '```json\n{"recommendations":[]}\n```';
    expect(extrairJson(bruto)).toBe('{"recommendations":[]}');
  });

  it("devolve o texto puro quando nao ha bloco", () => {
    expect(extrairJson('  {"recommendations":[]}  ')).toBe('{"recommendations":[]}');
  });
});

describe("trail-recommendations — normalizacao para o contrato", () => {
  it("corrige prioridade sem acento para o enum do contrato", () => {
    const normalizado = normalizarRespostaModelo({
      recommendations: [
        { trailId: "a", title: "A", reason: "r", priority: "media" },
        { trailId: "b", title: "B", reason: "r", priority: "HIGH" },
        { trailId: "c", title: "C", reason: "r", priority: "???" },
      ],
    }) as { recommendations: Array<{ priority: string }> };

    expect(normalizado.recommendations.map((r) => r.priority)).toEqual(["média", "alta", "média"]);
  });

  it("preenche skillGap ausente e mantem a resposta valida no contrato", () => {
    const normalizado = normalizarRespostaModelo({
      recommendations: [{ trailId: "a", title: "A", reason: "r", priority: "baixa" }],
    });

    expect(TrailRecommendationsResponseSchema.safeParse(normalizado).success).toBe(true);
  });

  it("nao mexe em resposta que nao tem lista de recomendacoes", () => {
    expect(normalizarRespostaModelo("texto")).toBe("texto");
  });
});

describe("trail-recommendations — reserva heuristica quando a IA falha", () => {
  it("coloca a trilha do departamento primeiro, com prioridade alta", () => {
    const resultado = montarRecomendacoesHeuristicas(
      [trilha("1", "Geral", null), trilha("2", "Vendas", "Vendas")],
      "Vendas",
    );

    expect(resultado.recommendations[0].trailId).toBe("2");
    expect(resultado.recommendations[0].priority).toBe("alta");
    expect(resultado.recommendations[0].reason).toContain("Vendas");
  });

  it("respeita o teto de 5 recomendacoes", () => {
    const muitas = Array.from({ length: 8 }, (_, i) => trilha(String(i), `T${i}`, null));
    expect(montarRecomendacoesHeuristicas(muitas, null).recommendations).toHaveLength(5);
  });

  it("a reserva atende ao contrato — o front nunca recebe formato invalido", () => {
    const resultado = montarRecomendacoesHeuristicas([trilha("1", "Onboarding", "RH")], "RH");
    expect(TrailRecommendationsResponseSchema.safeParse(resultado).success).toBe(true);
  });

  // A edge cai na reserva mesmo com catálogo vazio (usuário sem trilha publicada):
  // lista vazia e válida no contrato, para a tela explicar em vez de estourar 500.
  it("sem trilhas publicadas devolve lista vazia valida, nao erro", () => {
    const resultado = montarRecomendacoesHeuristicas([], null);

    expect(resultado.recommendations).toEqual([]);
    expect(resultado.source).toBe("heuristica");
    expect(TrailRecommendationsResponseSchema.safeParse(resultado).success).toBe(true);
  });
});
