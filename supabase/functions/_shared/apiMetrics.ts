/**
 * Produtor de `api_request_logs`.
 *
 * A tabela existia sem produtor: `get_error_budget_30d` le `api_request_logs` para o
 * card "API externa" do painel Error Budget, mas nenhuma camada gravava — o card
 * ficava em "Sem dados" para sempre, mesmo com as Edge Functions chamando OpenRouter
 * e Resend de verdade.
 *
 * Este helper registra cada chamada de saida com endpoint, metodo, status e duracao.
 * Ficam fora do log o corpo de request/response (PII e prompt) e o IP: o card so
 * precisa de taxa de sucesso.
 *
 * A gravacao e best-effort: se o insert falhar, a chamada original segue. Telemetria
 * nunca pode derrubar a feature.
 */

const TIMEOUT_INSERT_MS = 5000;
const LIMITE_ENDPOINT = 300;

export interface ChamadaApiRegistrada {
  url: string;
  metodo?: string;
  status: number;
  durationMs: number;
}

/** `host + caminho` sem query string: e o que agrega por servico no painel. */
export function endpointDeUrl(url: string): string {
  try {
    const alvo = new URL(url);
    const caminho = `${alvo.host}${alvo.pathname}`.replace(/\/+$/, "");
    return (caminho || alvo.host).slice(0, LIMITE_ENDPOINT);
  } catch {
    return url.slice(0, LIMITE_ENDPOINT);
  }
}

function emSegundoPlano(tarefa: Promise<unknown>): void {
  const runtime = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
  if (runtime?.waitUntil) {
    try {
      runtime.waitUntil(tarefa);
      return;
    } catch {
      /* runtime recusou: cai no fire-and-forget */
    }
  }
  void tarefa;
}

export async function registrarChamadaApi(chamada: ChamadaApiRegistrada): Promise<boolean> {
  const base = Deno.env.get("SUPABASE_URL");
  const chave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !chave) return false;

  const status = Number.isFinite(chamada.status) ? Math.trunc(chamada.status) : 0;
  try {
    const resposta = await fetch(`${base}/rest/v1/api_request_logs`, {
      method: "POST",
      headers: {
        apikey: chave,
        Authorization: `Bearer ${chave}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        endpoint: endpointDeUrl(chamada.url),
        method: (chamada.metodo ?? "GET").toUpperCase().slice(0, 10),
        // Chamada que nunca chegou ao destino (DNS, TLS, timeout) entra como 0 e
        // conta como falha no error budget: e indisponibilidade do fornecedor.
        response_status: status,
        duration_ms: Math.max(0, Math.round(chamada.durationMs)),
      }),
      signal: AbortSignal.timeout(TIMEOUT_INSERT_MS),
    });
    if (!resposta.ok) {
      console.error(`api metrics: insert respondeu ${resposta.status}`);
      return false;
    }
    return true;
  } catch (erro) {
    console.error("api metrics: insert indisponivel", erro);
    return false;
  }
}

/**
 * `fetch` com metrica. Trocar `await fetch(url, init)` por
 * `await fetchComMetrica(url, init)`: mesma assinatura, mesmo retorno e mesmo
 * tratamento de erro do chamador.
 */
export async function fetchComMetrica(url: string, init?: RequestInit): Promise<Response> {
  const inicio = Date.now();
  try {
    const resposta = await fetch(url, init);
    emSegundoPlano(
      registrarChamadaApi({
        url,
        metodo: init?.method,
        status: resposta.status,
        durationMs: Date.now() - inicio,
      }),
    );
    return resposta;
  } catch (erro) {
    emSegundoPlano(
      registrarChamadaApi({
        url,
        metodo: init?.method,
        status: 0,
        durationMs: Date.now() - inicio,
      }),
    );
    throw erro;
  }
}