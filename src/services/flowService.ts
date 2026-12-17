import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/services/loggingService";

/**
 * Funil de fluxos (etapa 199 do plano de UX).
 *
 * Mede tempo-ate-a-acao e conclusao — o que `audit_logs` nao responde. A
 * conversao de NEGOCIO continua vindo das tabelas de dominio (resgates,
 * kudos, presencas); este dado so diz quanto tempo as pessoas levam e onde
 * desistem.
 *
 * Regra de ouro: falha de envio nao pode sumir calada. O `auditService.log`
 * engole erro em producao (auditService.ts:70-78); aqui a perda e contada e
 * avisada uma vez por sessao, senao a mediana e a taxa saem mentindo.
 */

export const FLUXOS = ["resgate", "ponto", "kudos", "trilha_modulo", "missao_criar"] as const;
export type Fluxo = (typeof FLUXOS)[number];

export type FaseDeFluxo = "flow_start" | "flow_step" | "flow_done" | "flow_error";

/** Abaixo disso a mediana nao representa ninguem. */
export const MINIMO_PARA_FUNIL = 5;

const CHAVE_DA_SESSAO = "ux:flow:session";

let perdasDeEnvio = 0;
let jaAvisouPerda = false;

/** Contador do que nao chegou ao banco nesta sessao (visivel em teste). */
export function perdasDeEnvioDoFunil(): number {
  return perdasDeEnvio;
}

export function zerarPerdasDoFunil(): void {
  perdasDeEnvio = 0;
  jaAvisouPerda = false;
}

/**
 * Identificador da sessao: um por aba, para o relatorio conseguir agrupar os
 * eventos do mesmo percurso sem usar `user_id`.
 */
export function idDaSessao(): string {
  try {
    const guardada = window.sessionStorage.getItem(CHAVE_DA_SESSAO);
    if (guardada) return guardada;
    const nova = crypto.randomUUID();
    window.sessionStorage.setItem(CHAVE_DA_SESSAO, nova);
    return nova;
  } catch {
    return crypto.randomUUID();
  }
}

export function viewportAtual(): "m" | "d" {
  if (typeof window === "undefined") return "d";
  return window.matchMedia("(min-width: 768px)").matches ? "d" : "m";
}

interface RegistroDeFluxo {
  flow: Fluxo;
  phase: FaseDeFluxo;
  step?: string;
}

export async function registrarFaseDoFluxo({ flow, phase, step }: RegistroDeFluxo): Promise<boolean> {
  try {
    // Tabela nova: o tipo gerado ainda nao a conhece.
    const { error } = await supabase.from("ux_flow_events" as never).insert({
      flow,
      phase,
      step: step ?? null,
      session_id: idDaSessao(),
      viewport: viewportAtual(),
    } as never);

    if (error) throw error;
    return true;
  } catch (erro) {
    perdasDeEnvio += 1;
    if (!jaAvisouPerda) {
      jaAvisouPerda = true;
      // Telemetria nunca pode derrubar o fluxo: o logger chega mockado sem `warn` em testes.
      (logger as { warn?: (...args: unknown[]) => void }).warn?.(
        "[funil] evento nao gravado — conclusao e mediana ficam subcontadas",
        `perdas=${perdasDeEnvio}`,
        erro,
      );
    }
    return false;
  }
}

export interface ResumoDeFluxo {
  fluxo: Fluxo;
  iniciados: number;
  concluidos: number;
  falharam: number;
  /** flow_done / flow_start em %. `null` quando nao ha amostra suficiente. */
  conclusao: number | null;
  /** flow_error / flow_start em %. `null` quando nao ha amostra suficiente. */
  taxaDeErro: number | null;
  /** Mediana em segundos entre o start e o done da mesma sessao. */
  medianaSegundos: number | null;
}

interface LinhaDeFunil {
  flow: string;
  phase: string;
  session_id: string;
  occurred_at: string;
}

function mediana(valores: number[]): number | null {
  if (valores.length === 0) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 === 0 ? (ordenados[meio - 1] + ordenados[meio]) / 2 : ordenados[meio];
}

/**
 * Agrega as linhas cruas em conclusao, taxa de erro e mediana de tempo por
 * fluxo. Pura — o componente so formata.
 */
export function resumirFunil(linhas: LinhaDeFunil[]): ResumoDeFluxo[] {
  return FLUXOS.map((fluxo) => {
    const doFluxo = linhas.filter((l) => l.flow === fluxo);
    const iniciados = doFluxo.filter((l) => l.phase === "flow_start").length;
    const concluidos = doFluxo.filter((l) => l.phase === "flow_done").length;
    const falharam = doFluxo.filter((l) => l.phase === "flow_error").length;

    // Tempo: primeiro start e primeiro done da mesma sessao, nao a lista toda
    // (sessao que faz dois resgates teria dois pares).
    const iniciosPorSessao = new Map<string, number>();
    const duracoes: number[] = [];
    for (const linha of doFluxo) {
      const quando = new Date(linha.occurred_at).getTime();
      if (linha.phase === "flow_start" && !iniciosPorSessao.has(linha.session_id)) {
        iniciosPorSessao.set(linha.session_id, quando);
      }
    }
    const jaContada = new Set<string>();
    for (const linha of doFluxo) {
      if (linha.phase !== "flow_done" || jaContada.has(linha.session_id)) continue;
      const inicio = iniciosPorSessao.get(linha.session_id);
      if (inicio === undefined) continue;
      jaContada.add(linha.session_id);
      duracoes.push((new Date(linha.occurred_at).getTime() - inicio) / 1000);
    }

    const temAmostra = iniciados >= MINIMO_PARA_FUNIL;
    return {
      fluxo,
      iniciados,
      concluidos,
      falharam,
      conclusao: temAmostra ? Math.round((concluidos / iniciados) * 100) : null,
      taxaDeErro: temAmostra ? Math.round((falharam / iniciados) * 100) : null,
      medianaSegundos: duracoes.length >= MINIMO_PARA_FUNIL ? Math.round(mediana(duracoes) ?? 0) : null,
    };
  });
}

export async function carregarFunil(desdeIso: string): Promise<LinhaDeFunil[]> {
  const { data, error } = await supabase
    .from("ux_flow_events" as never)
    .select("flow, phase, session_id, occurred_at")
    .gte("occurred_at", desdeIso)
    .order("occurred_at", { ascending: true })
    .limit(20000);

  if (error) throw error;
  return (data ?? []) as unknown as LinhaDeFunil[];
}
