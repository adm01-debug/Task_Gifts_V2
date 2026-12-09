/**
 * Lógica pura da trail-recommendations: parsing da resposta do modelo,
 * normalização para o contrato e recomendação heurística de reserva.
 * Fora do index.ts para poder ser testada sem subir o servidor HTTP.
 */

export interface TrilhaDisponivel {
  id: string;
  title: string;
  description: string | null;
  department_id: string | null;
  estimated_hours: number | null;
  xp_reward: number | null;
  departments: { name: string } | null;
}

/** Extrai JSON de uma resposta que venha embrulhada em bloco markdown. */
export function extrairJson(content: string): string {
  if (content.includes("```json")) return content.split("```json")[1].split("```")[0].trim();
  if (content.includes("```")) return content.split("```")[1].split("```")[0].trim();
  return content.trim();
}

/**
 * Ajusta o que o modelo costuma variar (prioridade sem acento, campo ausente)
 * para o formato do contrato, evitando perder uma resposta boa por detalhe.
 */
export function normalizarRespostaModelo(bruto: unknown): unknown {
  if (!bruto || typeof bruto !== "object") return bruto;
  const obj = bruto as Record<string, unknown>;
  const lista = obj.recommendations;
  if (!Array.isArray(lista)) return bruto;

  const prioridades: Record<string, "alta" | "média" | "baixa"> = {
    alta: "alta",
    high: "alta",
    media: "média",
    média: "média",
    medium: "média",
    mod: "média",
    baixa: "baixa",
    low: "baixa",
  };

  return {
    ...obj,
    recommendations: lista.map((item) => {
      if (!item || typeof item !== "object") return item;
      const r = item as Record<string, unknown>;
      const chave = String(r.priority ?? "").trim().toLowerCase();
      return {
        ...r,
        priority: prioridades[chave] ?? "média",
        skillGap: typeof r.skillGap === "string" ? r.skillGap : "",
      };
    }),
  };
}

/**
 * Recomendação sem IA: mesma estrutura do contrato, ordenada por departamento.
 * Usada quando o provedor de IA está indisponível — o colaborador continua
 * recebendo trilhas coerentes em vez de um erro na tela.
 */
export function montarRecomendacoesHeuristicas(
  trilhas: TrilhaDisponivel[],
  departamento: string | null,
) {
  const doDepartamento = departamento
    ? trilhas.filter((t) => t.departments?.name === departamento)
    : [];
  const outras = trilhas.filter((t) => !doDepartamento.includes(t));

  const ordenadas = [...doDepartamento, ...outras].slice(0, 5);

  return {
    source: "heuristica",
    recommendations: ordenadas.map((t, i) => ({
      trailId: t.id,
      title: t.title,
      reason: doDepartamento.includes(t)
        ? `Trilha do seu departamento (${departamento}) que você ainda não iniciou.`
        : "Trilha publicada que você ainda não iniciou e que amplia seu repertório.",
      priority: i === 0 ? "alta" : i < 3 ? "média" : "baixa",
      skillGap: t.description?.trim() || "Competências da trilha",
    })),
    analysis: {
      strengths: [],
      gaps: [],
      nextSteps: departamento
        ? `Comece pelas trilhas do departamento ${departamento} e depois avance para as demais.`
        : "Comece pela trilha de maior prioridade e conclua antes de abrir a próxima.",
    },
  };
}
