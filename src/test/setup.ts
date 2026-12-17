import "@testing-library/jest-dom";
import { afterEach, beforeEach } from "vitest";

// Mock das variaveis de ambiente do Supabase para testes unitarios.
// O @supabase/supabase-js@2.118+ valida o URL na criacao do cliente;
// sem esse mock, a importacao de qualquer service que usa o cliente falha.
// Se env real (URL + chave) for fornecido (.env.local / ambiente), preserva-o
// para os testes de integracao/seguranca (rls.test.ts, rpcAccess.test.ts)
// alcancarem o host real; caso contrario, usa o mock de rede inexistente.
//
// Etapa 171: a chave canonica e VITE_SUPABASE_PUBLISHABLE_KEY — e a que o build
// publica. Antes o gate `isMock` exigia VITE_SUPABASE_ANON_KEY e, com URL e
// PUBLISHABLE validos mas ANON ausente, os testes de RLS/RPC eram desviados
// para `https://test.supabase.co`: qualquer erro de rede satisfazia as
// assercoes frouxas e o teste "passava" sem tocar no banco.
const realUrl = import.meta.env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const realKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  "";

const isMock =
  !realUrl ||
  !realKey ||
  realUrl.includes("placeholder.supabase.co") ||
  realUrl.includes("test.supabase.co");

if (isMock) {
  import.meta.env.VITE_SUPABASE_URL = "https://test.supabase.co";
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY = "test-anon-key";
} else {
  // Propaga o env real tambem para process.env (os testes de RLS/RPC leem process.env).
  import.meta.env.VITE_SUPABASE_URL = realUrl;
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY = realKey;
  import.meta.env.VITE_SUPABASE_ANON_KEY = realKey;
  process.env.VITE_SUPABASE_URL = realUrl;
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = realKey;
  process.env.VITE_SUPABASE_ANON_KEY = realKey;
}

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// Recharts requires ResizeObserver
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as any).ResizeObserver = ResizeObserverMock;

// Etapa 193: a coleta de eventos de UX e opt-in (VITE_ENABLE_ANALYTICS ===
// "true"). Sem .env no ambiente de teste a flag chega undefined e a suite
// inteira de telemetria (183, 184, 185, 193) pararia de emitir. Os casos que
// testam o kill-switch fazem vi.stubEnv por cima deste valor.
(import.meta.env as Record<string, unknown>).VITE_ENABLE_ANALYTICS ??= "true";

// Etapa 199: Radix Dialog/Sheet/Select aplicam `pointer-events: none` no <body>
// ao abrir e so liberam ao fechar. Quando o teste desmonta a arvore sem fechar o
// dialogo, o valor residual fica no body e o teste SEGUINTE do mesmo arquivo
// falha com "Unable to perform pointer interaction as the element has
// `pointer-events: none`" — nenhum `user.click` funciona mais naquele arquivo.
// O reset vive aqui para valer em toda a suite, e nao em cada teste.
//
// A limpeza roda tambem no `beforeEach` porque a ordem de desmontagem importa:
// quando o Radix restaura, no unmount, o valor capturado no mount, ele devolve
// `pointer-events: none` DEPOIS do `afterEach` — o residuo sobrevive ao arquivo
// e derruba o primeiro `user.click` do teste seguinte. Limpar no inicio de todo
// teste e o unico ponto independente dessa ordem (flake que reprovou o CI do
// #899 em `atribuicaoCargoSoAtivos` e `tarefasDoCargoTela`).
function liberarPointerEvents() {
  document.body.style.pointerEvents = "";
  document.body.removeAttribute("data-scroll-locked");
  // Algumas versoes do Radix/RemoveScroll marcam o <html>; como o valor e
  // herdado, o filho continua bloqueado mesmo com o body limpo.
  document.documentElement.style.pointerEvents = "";
}

beforeEach(liberarPointerEvents);
afterEach(liberarPointerEvents);
