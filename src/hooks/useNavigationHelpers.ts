import { useCallback, useEffect, useRef } from "react";
import { useNavigate, useLocation, useNavigationType } from "react-router-dom";
import { useNavigationGuardContext } from "@/contexts/NavigationGuardContext";
import { padraoDaRota, track } from "@/lib/trackEventos";

/** De onde veio o Voltar: botao do app, gesto de borda ou navegador (POP). */
export type MetodoDeVoltar = "button" | "swipe" | "browser";

/**
 * useSmartBack - Provides intelligent back navigation
 * Falls back to a default route if there's no browser history
 */
export function useSmartBack(fallbackPath = "/") {
  const navigate = useNavigate();
  const location = useLocation();
  // Derivado do location (sem effect, sem ref): quem esconde/mostra botao
  // precisa re-renderizar quando o historico interno aparece, e o goBack
  // precisa enxergar o mesmo valor no clique.
  const podeVoltar = location.key !== "default";

  const { tentarSaida } = useNavigationGuardContext();

  const voltarCom = useCallback(
    (method: MetodoDeVoltar) => {
      // Guarda de formulario com alteracoes: Voltar desktop, Voltar mobile e
      // swipe passam todos por aqui, entao um unico ponto cobre as ~89 rotas.
      if (tentarSaida()) return;
      // Etapa 183: o que o usuario fez e se o Voltar teve de inventar o destino.
      track("nav_back", {
        method,
        used_fallback: !podeVoltar,
        from: padraoDaRota(location.pathname),
        to: podeVoltar ? null : padraoDaRota(fallbackPath),
      });
      if (podeVoltar) {
        navigate(-1);
      } else {
        navigate(fallbackPath);
      }
    },
    [navigate, fallbackPath, podeVoltar, tentarSaida, location.pathname],
  );

  const goBack = useCallback(() => voltarCom("button"), [voltarCom]);
  const voltarPorGesto = useCallback(() => voltarCom("swipe"), [voltarCom]);

  return { goBack, voltarPorGesto, canGoBack: podeVoltar };
}

/**
 * Voltar do proprio navegador (botao do aparelho, popstate) nao passa por
 * `goBack`: e detectado pela troca de rota POP. Emite `nav_back` com
 * `method: "browser"` para o painel comparar com botao e gesto.
 */
export function useTelemetriaDeVoltarDoNavegador() {
  const location = useLocation();
  const tipoNavegacao = useNavigationType();
  const ultima = useRef<string | null>(null);

  useEffect(() => {
    const anterior = ultima.current;
    ultima.current = location.pathname;
    if (tipoNavegacao !== "POP" || !anterior) return;
    track("nav_back", {
      method: "browser",
      used_fallback: false,
      from: padraoDaRota(anterior),
      to: padraoDaRota(location.pathname),
    });
  }, [location.key, location.pathname, tipoNavegacao]);
}

/**
 * Posicoes de rolagem por entrada do historico.
 *
 * Fica no modulo (nao dentro do hook) porque o hook roda em mais de um lugar e
 * instancias montadas depois nao podem zerar o que ja foi salvo. `window` evita
 * erro se o modulo for avaliado no servidor.
 */
const posicoesRolagem: Map<string, RolagemSalva> =
  (globalThis as { __posicoesRolagem?: Map<string, RolagemSalva> }).__posicoesRolagem ??
  new Map<string, RolagemSalva>();
(globalThis as { __posicoesRolagem?: Map<string, RolagemSalva> }).__posicoesRolagem = posicoesRolagem;

interface RolagemSalva {
  window: number;
  /** scrollTop da area rolavel principal, quando a pagina roda em container (desktop com sidebar). */
  container: number;
}

/** Tempo maximo esperando o conteudo assincrono (react-query) crescer o suficiente. */
const ESPERA_CONTEUDO_MS = 1000;

function containerRolavel(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const el = document.querySelector<HTMLElement>("[data-scroll-container]");
  return el ?? null;
}

function podeRolar(alvoWindow: number, alvoContainer: number): boolean {
  // O conteudo chegou quando a pagina ja tem altura para a posicao salva.
  if (alvoWindow > 0 && document.documentElement.scrollHeight < alvoWindow + window.innerHeight) {
    return false;
  }
  // So espera o container quando ele realmente rola; marcado mas sem sobra
  // (conteudo curto) nao pode segurar a restauracao ate o timeout.
  const container = containerRolavel();
  if (
    alvoContainer > 0 &&
    container &&
    container.scrollHeight > container.clientHeight &&
    container.scrollHeight < alvoContainer + container.clientHeight
  ) {
    return false;
  }
  return true;
}

type Tela = { pathname: string; search: string; state: unknown };

/** Parametros que trocam o conteudo inteiro: pagina de lista e perfil visitado. */
const PARAMETROS_DE_OUTRA_TELA = ["page", "user"];

/** Mesmo pathname, com query (fora os acima) ou state diferentes: e a mesma tela. */
function mudouSoNaMesmaTela(antes: Tela, depois: Tela): boolean {
  if (antes.pathname !== depois.pathname) return false;
  // Link para a propria URL (nada mudou) segue levando ao topo.
  if (antes.search === depois.search && antes.state === depois.state) return false;
  const a = new URLSearchParams(antes.search);
  const d = new URLSearchParams(depois.search);
  return PARAMETROS_DE_OUTRA_TELA.every((nome) => a.get(nome) === d.get(nome));
}

/**
 * useScrollRestoration - Restaura a rolagem so ao Voltar (POP) e a mantem
 * entre visitas.
 *
 * - Salva a cada scroll (com throttle) indexado por `location.key`, entao cada
 *   entrada do historico tem a sua posicao.
 * - Restaura somente quando a navegacao e POP (Voltar/Avancar do navegador ou
 *   do app). Em PUSH/REPLACE abre no topo, para uma tela nova nao "nascer rolada".
 * - PUSH/REPLACE que so troca query ou state na MESMA tela (aba, filtro, modal
 *   com entrada no historico) nao mexe na rolagem. Excecoes: `?page=` (pagina
 *   nova de uma lista) e `?user=` (perfil de outra pessoa) comecam no topo.
 * - Espera ate ~1s o conteudo assincrono crescer o suficiente antes de rolar.
 */
export function useScrollRestoration() {
  const location = useLocation();
  const tipoNavegacao = useNavigationType();

  // Salva: no scroll (throttle por frame) e ao sair da entrada.
  useEffect(() => {
    const chave = location.key;
    let frame = 0;
    let pendente = false;

    const salvar = () => {
      pendente = false;
      posicoesRolagem.set(chave, {
        window: window.scrollY,
        container: containerRolavel()?.scrollTop ?? 0,
      });
    };
    const aoRolar = () => {
      if (pendente) return;
      pendente = true;
      frame = requestAnimationFrame(salvar);
    };

    window.addEventListener("scroll", aoRolar, { passive: true });
    document.addEventListener("scroll", aoRolar, { passive: true, capture: true });

    // Sem salvar no unmount: ao sair por troca de entrada o scrollY ja e o da
    // pagina nova (ou 0) e sobrescreveria a posicao da entrada que ficou para
    // tras. O ultimo evento de scroll ja guardou o valor certo.
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", aoRolar);
      document.removeEventListener("scroll", aoRolar, { capture: true });
    };
  }, [location.key]);

  // Nova entrada (PUSH/REPLACE) abre no topo; Voltar/Avancar restaura.
  // A rota nova pode ter sido guardada antes: sem apagar, ela voltaria rolada.
  const telaAnterior = useRef<{ pathname: string; search: string; state: unknown } | null>(null);
  useEffect(() => {
    const anterior = telaAnterior.current;
    telaAnterior.current = { pathname: location.pathname, search: location.search, state: location.state };

    if (tipoNavegacao !== "POP") {
      if (anterior && mudouSoNaMesmaTela(anterior, telaAnterior.current)) {
        // A entrada nova herda a posicao atual, para o Voltar/Avancar acha-la.
        posicoesRolagem.set(location.key, {
          window: window.scrollY,
          container: containerRolavel()?.scrollTop ?? 0,
        });
        return;
      }
      posicoesRolagem.set(location.key, { window: 0, container: 0 });
      window.scrollTo(0, 0);
      const containerNoTopo = containerRolavel();
      if (containerNoTopo) containerNoTopo.scrollTop = 0;
      return;
    }

    const salvo = posicoesRolagem.get(location.key);
    const alvoWindow = salvo?.window ?? 0;
    const alvoContainer = salvo?.container ?? 0;
    if (alvoWindow === 0 && alvoContainer === 0) {
      // Entrada que nunca foi rolada (formulario, detalhe recem-aberto) volta ao topo.
      window.scrollTo(0, 0);
      return;
    }

    let cancelado = false;
    const inicio = Date.now();
    let frame = 0;

    const tentar = () => {
      if (cancelado) return;
      if (podeRolar(alvoWindow, alvoContainer) || Date.now() - inicio > ESPERA_CONTEUDO_MS) {
        window.scrollTo(0, alvoWindow);
        const container = containerRolavel();
        if (container && alvoContainer) container.scrollTop = alvoContainer;
        return;
      }
      frame = requestAnimationFrame(tentar);
    };
    frame = requestAnimationFrame(tentar);

    return () => {
      cancelado = true;
      if (frame) cancelAnimationFrame(frame);
    };
  }, [location.key, location.pathname, location.search, location.state, tipoNavegacao]);
}
