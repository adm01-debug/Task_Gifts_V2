import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import * as Sentry from "@sentry/react";
import { createRoutesFromChildren, matchRoutes, useLocation, useNavigationType } from "react-router-dom";
import {
  criarTetoPorSessao,
  limparSpan,
  limparTexto,
  mascararValor,
  urlSemSegredo,
} from "@/lib/sentryPrivacidade";
import { ligarDestinoSentry } from "@/lib/destinoSentryDeEventos";
import { iniciarWebVitals } from "@/lib/webVitals";
import { iniciarColetaDeEventos } from "@/lib/coletaDeEventos";
import App from "./App.tsx";
import "./index.css";

// Sentry — configuração condicional por ambiente (Item #6).
// Regras:
//  - Só inicializa quando VITE_SENTRY_DSN está definido.
//  - Em produção: amostragem baixa de traces e sessions para não gastar quota.
//  - Nenhuma informação de pessoa sai do sistema (decisão do dono, 25/12/2026):
//    sem gravação de tela, coleta automática desligada e máscara antes do envio.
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
  const cabeNoTetoDaSessao = criarTetoPorSessao();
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
    ],
    tracesSampleRate: IS_PROD ? 0.1 : 1.0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    // GUARD: a partir do SDK 11 a coleta vem LIGADA por padrão. Não remover.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { allow: ["user-agent"] },
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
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
      /^chrome-extension:\/\//i,
      /^safari(-web)?-extension:\/\//i,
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
      // Máscara de e-mail, CPF, telefone e token em todo texto livre.
      if (typeof event.message === "string") event.message = limparTexto(event.message);
      if (typeof event.transaction === "string") {
        event.transaction = limparTexto(event.transaction);
      }
      if (event.logentry) {
        if (event.logentry.message) event.logentry.message = limparTexto(event.logentry.message);
        delete event.logentry.params;
      }
      for (const exc of event.exception?.values ?? []) {
        if (typeof exc.value === "string") exc.value = limparTexto(exc.value);
        if (exc.mechanism?.data) {
          exc.mechanism.data = mascararValor(exc.mechanism.data) as typeof exc.mechanism.data;
        }
      }
      if (event.extra) event.extra = mascararValor(event.extra) as typeof event.extra;
      if (event.contexts) event.contexts = mascararValor(event.contexts) as typeof event.contexts;
      if (event.tags) event.tags = mascararValor(event.tags) as typeof event.tags;
      if (event.user) event.user = event.user.id === undefined ? {} : { id: event.user.id };
      // Teto por aba: a cota de erros é uma só para todos os sistemas.
      const primeiro = event.exception?.values?.[0];
      const assinatura =
        `${primeiro?.type ?? ""}|${primeiro?.value ?? event.message ?? ""}`.slice(0, 300);
      return cabeNoTetoDaSessao(assinatura) ? event : null;
    },
    beforeSendSpan: (span) => limparSpan(span),

    // Breadcrumb de navegacao guarda de/para e o de fetch/xhr guarda a URL
    // chamada; os dois passam pelo mesmo corte de query e hash.
    beforeBreadcrumb(breadcrumb) {
      // O console pode trazer nome de colaborador: essa trilha não sai.
      if (breadcrumb.category === "console") return null;
      // A trilha de clique descreve o elemento com aria-label/title/alt, que
      // costumam levar o nome de quem aparece na tela.
      if (typeof breadcrumb.message === "string") {
        breadcrumb.message = limparTexto(
          breadcrumb.category?.startsWith("ui.")
            ? breadcrumb.message.replace(/\[(?:aria-label|title|alt|name)="[\s\S]*?"\]/g, "")
            : breadcrumb.message,
        );
      }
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
      breadcrumb.data = mascararValor(dados) as typeof dados;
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
