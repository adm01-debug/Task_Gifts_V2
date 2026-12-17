import { supabase } from "@/integrations/supabase/client";

/**
 * Etapa 197: leitura agregada de `ux_events` (etapa 193) para o painel
 * "Saude da navegacao".
 *
 * Nao seleciona `user_id` — o painel trabalha so com a view agregada, de
 * proposito: KPI nao pode expor quem navegou.
 *
 * `n < 5` e tratado como "dados insuficientes" no componente, nao aqui.
 */

export const MINIMO_PARA_KPI = 5;

export type LinhaDeNavegacao = {
  rota: string;
  views: number;
  voltasRapidas: number;
  erros: number;
  naoEncontradas: number;
  abandonoDeFormulario: number;
  iniciouFormulario: number;
};

export type ResumoDaNavegacao = {
  totalViews: number;
  total404: number;
  totalErros: number;
  totalVoltasRapidas: number;
  rotas: LinhaDeNavegacao[];
  /** Ordem decrescente de problema; top 10 no painel. */
  problematicas: LinhaDeNavegacao[];
};

type RegistroBruto = {
  event: string;
  route_pattern: string | null;
};

/** Pura: recebe as linhas da tabela e devolve KPIs. Testavel sem banco. */
export function resumirNavegacao(linhas: RegistroBruto[]): ResumoDaNavegacao {
  const porRota = new Map<string, LinhaDeNavegacao>();
  let totalViews = 0;
  let total404 = 0;
  let totalErros = 0;
  let totalVoltasRapidas = 0;

  const obter = (rota: string) => {
    const atual = porRota.get(rota) ?? {
      rota,
      views: 0,
      voltasRapidas: 0,
      erros: 0,
      naoEncontradas: 0,
      abandonoDeFormulario: 0,
      iniciouFormulario: 0,
    };
    porRota.set(rota, atual);
    return atual;
  };

  for (const linha of linhas) {
    const rota = linha.route_pattern || "/";
    const atual = obter(rota);
    switch (linha.event) {
      case "page_view":
        atual.views += 1;
        totalViews += 1;
        break;
      case "nav_back":
        atual.voltasRapidas += 1;
        totalVoltasRapidas += 1;
        break;
      case "route_404":
        atual.naoEncontradas += 1;
        total404 += 1;
        break;
      case "form_start":
        atual.iniciouFormulario += 1;
        break;
      case "form_abandon":
        atual.abandonoDeFormulario += 1;
        break;
      default:
        if (linha.event.startsWith("erro") || linha.event.includes("mutation")) {
          atual.erros += 1;
          totalErros += 1;
        }
    }
  }

  const rotas = [...porRota.values()];
  // Score = erro + 404 + volta rapida, com peso maior para 404 (rota morta).
  const score = (l: LinhaDeNavegacao) =>
    l.erros + l.naoEncontradas * 2 + l.voltasRapidas + l.abandonoDeFormulario;

  return {
    totalViews,
    total404,
    totalErros,
    totalVoltasRapidas,
    rotas: rotas.sort((a, b) => b.views - a.views),
    problematicas: [...rotas].sort((a, b) => score(b) - score(a)).slice(0, 10),
  };
}

export async function carregarNavegacao(desdeIso: string): Promise<RegistroBruto[]> {
  const { data, error } = await supabase
    .from("ux_events" as never)
    .select("event, route_pattern")
    .gte("occurred_at", desdeIso)
    .limit(5000);
  if (error) throw error;
  return (data ?? []) as unknown as RegistroBruto[];
}
