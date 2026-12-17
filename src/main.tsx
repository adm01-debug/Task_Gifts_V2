import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import * as Sentry from "@sentry/react";
import { createRoutesFromChildren, matchRoutes, useLocation, useNavigationType } from "react-router-dom";
import { PARAMETROS_SECRETOS, urlSemSegredo } from "@/lib/sentryPrivacidade";
import { ligarDestinoSentry } from "@/lib/destinoSentryDeEventos";
import { iniciarWebVitals } from "@/lib/webVitals";
import { iniciarColetaDeEventos } from "@/lib/coletaDeEventos";
import App from "./App.tsx";
import "./index.css";

// Sentry — configuração condicional por ambiente (Item #6).
// Regras:
//  - Só inicializa quando VITE_SENTRY_DSN está definido.
//  - Em produção: amostragem baixa de traces e sessions para não gastar quota.
//  - Em dev/preview: sem replays de sessão contínua (apenas em erro), traces amostrados.
//  - Session Replay com mascaramento total de texto e mídia para proteger PII.
//  - Filtro beforeSend descarta erros de ruído conhecidos (extensões, network aborts).
const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;
// Etapa 191: MODE e "production" em QUALQUER `vite build`, inclusive no build
// de preview do Vercel — preview caia no mesmo environment da producao e
// herdava a amostragem baixa. VERCEL_ENV separa os dois ("production",
// "preview", "development"); fora do Vercel ele nao existe e cai em MODE.
const MODE = import.meta.env.MODE;
const AMBIENTE_VERCEL = (import.meta.env.VITE_VERCEL_ENV as string | undefined) || "";
const AMBIENTE = AMBIENTE_VERCEL || MODE;
const IS_PROD = AMBIENTE === "production";

if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: AMBIENTE,
    // Sem release o Sentry nao consegue agrupar "erro por versao" nem casar
    // o stack com o source map do deploy.
    // Anexo A18: o vite sempre define VITE_APP_VERSION no build
    // (ver vite.config.ts), por isso nao ha mais fallback para "undefined".
    release: import.meta.env.VITE_APP_VERSION,
    integrations: [
      // Etapa 186: integracao com o react-router nomeia a transacao pelo
      // padrao da rota (/trails/:id em vez de /trails/<uuid>).
      Sentry.reactRouterBrowserTracingIntegration({
        useLocation,
        useNavigationType,
        createRoutesFromChildren,
        matchRoutes,
      }),
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
        maskAllInputs: true,
      }),
    ],
    tracesSampleRate: IS_PROD ? 0.1 : 1.0,
    replaysSessionSampleRate: IS_PROD ? 0.05 : 0,
    replaysOnErrorSampleRate: 1.0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: {
        request: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
        response: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
      },
      httpBodies: [],
      // Os nomes de header herdados nao casam com query param nenhum; o que
      // importa aqui sao os parametros secretos. Mantidos os dois conjuntos
      // para nao remover nada que alguem esteja contando.
      urlQueryParams: {
        deny: ["forwarded", "-ip", "remote-", "via", "-user", ...PARAMETROS_SECRETOS],
      },
      genAI: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      graphQL: { document: false, variables: false },
    },
    ignoreErrors: [
      "ResizeObserver loop limit exceeded",
      "ResizeObserver loop completed with undelivered notifications.",
      "Non-Error promise rejection captured",
      "NetworkError when attempting to fetch resource",
      "AbortError",
      // Falha de chunk NAO e "Failed to fetch" generico: o erro real e
      // "Failed to fetch dynamically imported module", que este padrao deixa
      // passar (o Sentry recebe). Sem separar, a tela dizia "nossa equipe foi
      // notificada" e nada chegava (etapa 58).
      /^(?!.*(?:dynamically imported module|Loading chunk|ChunkLoadError)).*Failed to fetch/i,
      /Loading chunk \d+ failed/,
      /Loading CSS chunk \d+ failed/,
    ],
    denyUrls: [
      /extensions\//i,
      /^chrome:\/\//i,
      /^moz-extension:\/\//i,
    ],
    beforeSend(event, hint) {
      // Não enviar erros originados de extensões do browser.
      const stack = hint?.originalException instanceof Error
        ? hint.originalException.stack ?? ""
        : "";
      if (/chrome-extension:|moz-extension:/i.test(stack)) return null;

      // O deny de urlQueryParams nao cobre event.request.url nem o Referer:
      // sem isto o token do link de reset viaja junto com o erro.
      if (event.request) {
        const limpa = urlSemSegredo(event.request.url);
        if (limpa) event.request.url = limpa;
        delete event.request.query_string;
        const cabecalhos = event.request.headers;
        if (cabecalhos) {
          for (const nome of ["Referer", "referer", "Referrer", "referrer"]) {
            const valor = cabecalhos[nome];
            if (typeof valor === "string") {
              const refererLimpo = urlSemSegredo(valor);
              if (refererLimpo) cabecalhos[nome] = refererLimpo;
              else delete cabecalhos[nome];
            }
          }
        }
      }
      return event;
    },

    // Breadcrumb de navegacao guarda de/para e o de fetch/xhr guarda a URL
    // chamada; os dois passam pelo mesmo corte de query e hash.
    beforeBreadcrumb(breadcrumb) {
      const dados = breadcrumb.data;
      if (!dados) return breadcrumb;
      for (const chave of ["from", "to", "url"]) {
        const valor = dados[chave];
        if (typeof valor === "string") {
          const limpa = urlSemSegredo(valor);
          if (limpa) dados[chave] = limpa;
          else delete dados[chave];
        }
      }
      return breadcrumb;
    },
  });
}

// Etapa 183: os eventos de UX (nav_back) pousam no Sentry como breadcrumb e
// mensagem. Sem DSN o SDK e no-op; o kill-switch VITE_ENABLE_ANALYTICS e o
// Do-Not-Track sao checados dentro do track().
ligarDestinoSentry();

// Etapa 185: LCP, CLS, INP e TTFB de campo por rota (tambem respeitam o
// kill-switch e o Do-Not-Track dentro do track()).
iniciarWebVitals();

// Etapa 193: os page_view da fila viram linha em ux_events (lote de 10 s e
// envio keepalive na saida da pagina). Sem sessao ou sem a flag ligada, nada
// e enfileirado.
iniciarColetaDeEventos();


// Depois de um deploy, os chunks antigos somem do CDN e qualquer import()
// de rota lazy falha com "Failed to fetch dynamically imported module" —
// hoje isso caía no GlobalErrorBoundary e o usuário via "Algo deu errado"
// até limpar o cache. Recarrega uma vez para pegar o index.html novo.
window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  if (!navigator.onLine) return;
  const CHAVE = "tg:chunk-reload";
  const ultimo = Number(sessionStorage.getItem(CHAVE) ?? 0);
  if (Date.now() - ultimo < 30_000) return;
  sessionStorage.setItem(CHAVE, String(Date.now()));
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
