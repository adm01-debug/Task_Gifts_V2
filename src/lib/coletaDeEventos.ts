/**
 * Destino dos eventos de UX na tabela `ux_events` (etapa 193 do plano de UX).
 *
 * Os chamadores ja entregam tudo por `track()` (etapas 183, 184, 185); aqui so
 * entra o consumidor que grava no banco. Regras que a revisao do plano exigiu:
 *
 * - Opt-in: nada e enfileirado sem `VITE_ENABLE_ANALYTICS === "true"` e sem
 *   sessao. Anonimo e descartado de proposito (o funil de login fica fora da
 *   medicao), para a policy da tabela poder ser `TO authenticated` sem ruido.
 * - Flush em lote a cada 10 s e em `pagehide`/`visibilitychange`. Na saida da
 *   pagina vale `fetch(..., { keepalive: true })` com apikey e Bearer: o
 *   `sendBeacon` nao consegue mandar esses headers no PostgREST e o insert
 *   voltaria 401.
 * - Best-effort: falha de rede ou de policy nunca aparece para o usuario.
 */

import { supabase } from "@/integrations/supabase/client";
import {
  coletaDeEventosPermitida,
  eventosNaFila,
  registrarDestinoDeEventos,
  type DadosDoEvento,
  type NomeDeEvento,
} from "./trackEventos";

export const TABELA_DE_EVENTOS = "ux_events";
export const INTERVALO_DE_FLUSH_MS = 10_000;
/** Teto por requisicao: o PostgREST aceita muito mais, mas o lote pequeno falha menos. */
export const TAMANHO_MAXIMO_DO_LOTE = 50;

export type LinhaDeEvento = {
  event: NomeDeEvento;
  route_pattern: string;
  prev_pattern: string | null;
  nav_type: string | null;
  viewport: "m" | "d";
  role: string | null;
  release: string | null;
  occurred_at: string;
};

type Estado = {
  pendentes: LinhaDeEvento[];
  timer: ReturnType<typeof setInterval> | null;
  destravar: (() => void) | null;
  ouvintes: boolean;
};

const estado: Estado = { pendentes: [], timer: null, destravar: null, ouvintes: false };

/** Segmento de viewport usado nos relatorios ('m' ate 767 px, 'd' acima). */
export function segmentoDeViewport(largura: number): "m" | "d" {
  return largura < 768 ? "m" : "d";
}

function larguraAtual(): number {
  return typeof window === "undefined" ? 1024 : window.innerWidth;
}

/** Traduz um evento da fila em linha da tabela; `null` quando nao e de page_view. */
export function linhaDeEvento(
  evento: NomeDeEvento,
  dados: DadosDoEvento,
  ts: number,
  agora = ts,
): LinhaDeEvento | null {
  if (evento !== "page_view") return null;
  return {
    event: evento,
    route_pattern: String(dados.rota ?? "/"),
    prev_pattern: dados.anterior == null ? null : String(dados.anterior),
    nav_type: dados.nav == null ? null : String(dados.nav),
    viewport: segmentoDeViewport(Number(dados.viewport) || larguraAtual()),
    role: dados.papel == null ? null : String(dados.papel),
    release: dados.release == null ? null : String(dados.release),
    occurred_at: new Date(agora).toISOString(),
  };
}

/** Apikey e token da sessao viva, para o envio de saida de pagina. */
function credenciaisDeSaida(): { url: string; apikey: string; token: string | null } | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !apikey) return null;
  let token: string | null = null;
  try {
    const bruto = localStorage.getItem("sb-" + new URL(url).hostname.split(".")[0] + "-auth-token");
    token = bruto ? (JSON.parse(bruto)?.access_token ?? null) : null;
  } catch {
    token = null;
  }
  return { url, apikey, token };
}

/**
 * Envia o que esta pendente. `usarKeepalive` e para a saida da pagina.
 * Devolve quantas linhas foram entregues (0 num envio keepalive, que nao espera
 * resposta com confianca).
 */
export async function enviarPendentes(usarKeepalive = false): Promise<number> {
  if (estado.pendentes.length === 0) return 0;
  const lote = estado.pendentes.splice(0, TAMANHO_MAXIMO_DO_LOTE);

  if (usarKeepalive) {
    const credenciais = credenciaisDeSaida();
    if (!credenciais?.token) {
      estado.pendentes.unshift(...lote);
      return 0;
    }
    try {
      await fetch(`${credenciais.url}/rest/v1/${TABELA_DE_EVENTOS}`, {
        method: "POST",
        keepalive: true,
        headers: {
          apikey: credenciais.apikey,
          Authorization: `Bearer ${credenciais.token}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify(lote),
      });
      return lote.length;
    } catch {
      estado.pendentes.unshift(...lote);
      return 0;
    }
  }

  try {
    const { error } = await supabase.from(TABELA_DE_EVENTOS as never).insert(lote as never);
    if (error) throw error;
    return lote.length;
  } catch {
    // Devolve a fila (respeitando o teto) para a proxima janela tentar de novo.
    estado.pendentes.unshift(...lote);
    if (estado.pendentes.length > 500) estado.pendentes.length = 500;
    return 0;
  }
}

function aoSair(): void {
  void enviarPendentes(true);
}

/** Liga o destino na fila de eventos. Idempotente; devolve o desligamento. */
export function iniciarColetaDeEventos(): () => void {
  if (estado.destravar) return estado.destravar;

  estado.destravar = registrarDestinoDeEventos((evento, dados) => {
    const linha = linhaDeEvento(evento, dados, Date.now());
    if (!linha) return;
    if (!coletaDeEventosPermitida()) return;
    estado.pendentes.push(linha);
    if (estado.pendentes.length >= TAMANHO_MAXIMO_DO_LOTE) void enviarPendentes();
  });

  // Os eventos anteriores ao inicio da coleta estao so na fila; aproveita os
  // page_view que ja tiverem sido registrados.
  for (const registro of eventosNaFila()) {
    const linha = linhaDeEvento(registro.evento, registro.dados, registro.ts);
    if (linha) estado.pendentes.push(linha);
  }

  if (typeof window !== "undefined") {
    estado.timer = setInterval(() => void enviarPendentes(), INTERVALO_DE_FLUSH_MS);
    if (!estado.ouvintes) {
      window.addEventListener("pagehide", aoSair);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") aoSair();
      });
      estado.ouvintes = true;
    }
  }

  const desligar = () => {
    if (estado.timer) clearInterval(estado.timer);
    estado.timer = null;
    estado.destravar?.();
    estado.destravar = null;
  };
  return desligar;
}

/** So para teste: zera a fila de envio e as marcas de inicio. */
export function reiniciarColetaDeEventos(): void {
  estado.pendentes.length = 0;
  if (estado.timer) clearInterval(estado.timer);
  estado.timer = null;
  estado.destravar = null;
  estado.ouvintes = false;
}

/** So para teste: o que ainda nao foi enviado. */
export function pendentesDeEnvio(): LinhaDeEvento[] {
  return [...estado.pendentes];
}
