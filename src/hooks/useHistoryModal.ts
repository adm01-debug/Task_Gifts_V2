import { useCallback, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

/**
 * Etapa 180: no celular/PWA o Voltar do sistema deve fechar o modal aberto, nao
 * sair da pagina.
 *
 * Regras:
 * - Passa pelo router (navigate com state) em vez de history.pushState cru: o
 *   react-router guarda o indice do historico no state e um push cru apagava
 *   esse indice (navigate(-1) passava a falhar).
 * - Pilha LIFO: o Voltar so fecha o modal cuja entrada esta no topo; dialogo
 *   dentro de folha fecha na ordem certa.
 * - Fechar ao navegar (clicar num resultado) descarta a entrada sem voltar,
 *   senao o primeiro Voltar da pagina nao fazia nada.
 */
interface OpcoesDoModalDeHistorico {
  /** Identifica a entrada no historico; unico por modal. */
  id: string;
  /** Desliga o comportamento (ex.: modal aberto por deep link). */
  desativado?: boolean;
  /**
   * Consome a entrada com navigate(-1) (padrao) ou com replace na mesma URL.
   * Use "substituir" quando o app ja' empilhou uma rota propria do modal
   * (ex.: ?item=<id> na loja).
   */
  consumir?: "voltar" | "substituir";
}

const CHAVE_DA_ENTRADA = "tgModal";

export function useHistoryModal(open: boolean, onClose: () => void, opcoes: OpcoesDoModalDeHistorico) {
  // useLocation/useNavigate lancam fora de um <Router> (cartao isolado em
  // teste): nesse caso o hook fica inerte e so' repassa o fechamento da UI.
  // eslint-disable-next-line react-hooks/rules-of-hooks -- o try so' cobre o caso sem <Router>
  const rota = tryUse(() => useLocation()) ?? undefined;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const navegar = tryUse(() => useNavigate());
  return useEntradaNoHistorico(open, onClose, opcoes, rota, navegar);
}

function estadoDaEntrada(id: string) {
  return { [CHAVE_DA_ENTRADA]: id };
}

/** id do modal dono da entrada atual do historico (null nas demais). */
function modalDaEntradaAtual(id: string) {
  const estado = window.history.state as { usr?: Record<string, unknown> } | null;
  return estado?.usr?.[CHAVE_DA_ENTRADA] === id ? id : null;
}

function useEntradaNoHistorico(
  open: boolean,
  onClose: () => void,
  opcoes: OpcoesDoModalDeHistorico,
  rota: { pathname: string; search: string } | undefined,
  navigate: ReturnType<typeof useNavigate> | null,
) {
  const desativado = opcoes.desativado === true;
  const consumir = opcoes.consumir ?? "voltar";
  /** Ha' uma entrada nossa na pilha? */
  const temEntrada = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // navigate/rota mudam de identidade a cada render; guardar em ref deixa o
  // efeito depender so' do que abre/fecha o modal (senao o listener era
  // removido e registrado de novo no meio do Voltar).
  const navegarRef = useRef(navigate);
  const rotaRef = useRef(rota);
  useEffect(() => {
    navegarRef.current = navigate;
    rotaRef.current = rota;
  }, [navigate, rota]);
  const pathname = rota?.pathname ?? "";
  const search = rota?.search ?? "";

  useEffect(() => {
    if (!rotaRef.current || !navegarRef.current || !open || desativado || temEntrada.current) return;
    const navegar = navegarRef.current;
    const { pathname: caminho, search: busca } = rotaRef.current;
    temEntrada.current = true;
    // "substituir": o app ja' empilhou a rota do modal (?item=<id>), entao nao
    // ha' entrada extra para o Voltar consumir.
    if (consumir !== "substituir") {
      navegar(`${caminho}${busca}`, { replace: false, state: estadoDaEntrada(opcoes.id) });
    }

    // O react-router ja' ouviu este popstate antes de nos (registrou-se
    // primeiro), entao o estado lido aqui e' o da entrada de destino.
    const aoVoltar = () => {
      if (!temEntrada.current) return;
      if (modalDaEntradaAtual(opcoes.id)) return;
      temEntrada.current = false;
      onCloseRef.current();
    };
    window.addEventListener("popstate", aoVoltar);
    return () => window.removeEventListener("popstate", aoVoltar);
  }, [open, desativado, opcoes.id, consumir]);

  /**
   * Fechamento pedido pela UI (X, Esc, clique fora, Cancelar). Consome a
   * entrada pelo proprio historico para nao deixar uma pagina extra no Voltar.
   */
  const fechar = useCallback(() => {
    if (!temEntrada.current || !navigate) {
      onCloseRef.current();
      return;
    }
    temEntrada.current = false;
    if (consumir === "voltar") navigate(-1);
    else navigate(`${pathname}${search}`, { replace: true });
  }, [navigate, consumir, pathname, search]);

  /** Fechamento por navegacao: joga a entrada fora sem voltar. */
  const descartarEntrada = useCallback(() => {
    temEntrada.current = false;
  }, []);

  return { fechar, descartarEntrada, temEntrada: () => temEntrada.current };
}

/** Executa o hook e devolve null quando nao ha <Router> (o hook lanca). */
function tryUse<T>(usar: () => T): T | null {
  try {
    return usar();
  } catch {
    return null;
  }
}
