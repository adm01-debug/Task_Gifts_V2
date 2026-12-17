/**
 * Etapa 198 do PLANO-200-ETAPAS-UX-NAVEGACAO.md — regra de regressao de UX.
 *
 * Avalia `ux_events` das ultimas 2 h contra as 24 h anteriores e devolve um
 * alerta no mesmo formato dos outros `admin-alerts` (type/severity/title/
 * message/data). Puro: a funcao so busca as linhas e repassa. Os limiares sao
 * os do plano e ficam aqui, num lugar so, para a documentacao nao divergir.
 *
 * Anti-fadiga: uma regra produz no maximo 1 alerta por chamada e o texto e
 * agregado (nunca um alerta por rota). O corte de 1 por dia e feito pelo
 * agendador, que so chama esta funcao diariamente.
 */

export interface LinhaDeUx {
  event: string;
  route_pattern: string | null;
  occurred_at: string;
}

export interface AlertaDeUx {
  type: string;
  severity: "low" | "medium" | "high" | "critical";
  title: string;
  message: string;
  data?: Record<string, unknown>;
}

export const LIMIARES = {
  /** 404 por 1000 views acima disso e regressao. */
  paginaNaoEncontradaPorMil: 10,
  /** Voltar rapido (saiu em < 5 s) por 1000 views. */
  voltasRapidasPorMil: 120,
  /** Amostra minima para a regra valer — evita alarme de madrugada. */
  minimoDeViews: 50,
} as const;

interface Janela {
  views: number;
  naoEncontradas: number;
  voltasRapidas: number;
  porRota: Map<string, number>;
}

function resumir(linhas: LinhaDeUx[]): Janela {
  const janela: Janela = { views: 0, naoEncontradas: 0, voltasRapidas: 0, porRota: new Map() };
  for (const linha of linhas) {
    if (linha.event === "page_view") janela.views += 1;
    if (linha.event === "route_404") {
      janela.naoEncontradas += 1;
      const rota = linha.route_pattern ?? "/";
      janela.porRota.set(rota, (janela.porRota.get(rota) ?? 0) + 1);
    }
    if (linha.event === "nav_back") janela.voltasRapidas += 1;
  }
  return janela;
}

function porMil(parte: number, total: number): number {
  if (total === 0) return 0;
  return (parte / total) * 1000;
}

function rotaQueMaisErra(porRota: Map<string, number>): string | null {
  let pior: string | null = null;
  let maior = 0;
  for (const [rota, qtd] of porRota) {
    if (qtd > maior) {
      maior = qtd;
      pior = rota;
    }
  }
  return pior;
}

/**
 * @param recentes eventos das ultimas 2 h (logo depois do deploy)
 * @param referencia as 24 h anteriores, como linha de base
 */
export function avaliarRegressaoDeUx(recentes: LinhaDeUx[], referencia: LinhaDeUx[]): AlertaDeUx[] {
  const agora = resumir(recentes);
  if (agora.views < LIMIARES.minimoDeViews) return [];

  const antes = resumir(referencia);
  const alertas: AlertaDeUx[] = [];

  const taxa404Agora = porMil(agora.naoEncontradas, agora.views);
  if (taxa404Agora > LIMIARES.paginaNaoEncontradaPorMil) {
    const rota = rotaQueMaisErra(agora.porRota);
    alertas.push({
      type: "ux_rota_nao_encontrada",
      severity: taxa404Agora > LIMIARES.paginaNaoEncontradaPorMil * 3 ? "high" : "medium",
      title: "Rotas quebradas depois do deploy",
      message:
        `${taxa404Agora.toFixed(1)} tela(s) não encontrada(s) a cada 1000 aberturas` +
        ` (antes: ${porMil(antes.naoEncontradas, antes.views).toFixed(1)})` +
        (rota ? ` — pior rota: ${rota}` : ""),
      data: {
        rota,
        taxaPorMil: Number(taxa404Agora.toFixed(1)),
        baselinePorMil: Number(porMil(antes.naoEncontradas, antes.views).toFixed(1)),
        views: agora.views,
      },
    });
  }

  const voltasAgora = porMil(agora.voltasRapidas, agora.views);
  if (voltasAgora > LIMIARES.voltasRapidasPorMil) {
    alertas.push({
      type: "ux_volta_rapida",
      severity: "low",
      title: "Pessoas abrindo e saindo das telas",
      message:
        `${voltasAgora.toFixed(0)} saída(s) em menos de 5 s por 1000 aberturas` +
        ` (antes: ${porMil(antes.voltasRapidas, antes.views).toFixed(0)}) — algo não está onde se espera`,
      data: {
        taxaPorMil: Number(voltasAgora.toFixed(1)),
        baselinePorMil: Number(porMil(antes.voltasRapidas, antes.views).toFixed(1)),
        views: agora.views,
      },
    });
  }

  return alertas;
}
