import { useEffect, useMemo, useRef } from "react";
import { useLocation, Link, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { MARCA_APP } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { SEOHead } from "@/components/SEOHead";
import { BackLink } from "@/components/navigation/BackLink";
import { ErrorState } from "@/components/ui/error-state";
import { aliasAntigo, rotasSemelhantes } from "@/lib/rotaSemelhante";
import { useSmartBack } from "@/hooks/useNavigationHelpers";
import { padraoDaRota, referrerDeOrigem, registrarQuatroCentoEQuatro, track } from "@/lib/trackEventos";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { goBack, canGoBack } = useSmartBack("/");
  // Anexo A11: o 404 e uma pagina inteira; o foco vai para a regiao principal
  // para o leitor de tela anunciar o novo conteudo em vez de continuar na tela
  // anterior.
  const mainRef = useRef<HTMLElement>(null);
  // window.history.back() nao faz nada quando o 404 e a primeira pagina da aba
  // (link compartilhado, push, atalho) e, quando faz, pode sair do app.
  // Endereco antigo com casa fixa: vai direto, sem passar pelo 404.
  const destinoAntigo = useMemo(() => aliasAntigo(location.pathname), [location.pathname]);
  const sugestoes = useMemo(() => rotasSemelhantes(location.pathname, 3), [location.pathname]);
  const caminhoPedido = location.pathname + location.search;

  // Titulo da aba: a rota nao existe no manifesto, entao o useRouteTitle grava
  // o titulo generico, inclusive depois do 404 (quando a organizacao carrega).
  // Enquanto esta tela existir, qualquer regravacao e desfeita com a marca atual.
  useEffect(() => {
    // O navegador reescreve o que se grava em document.title (colapsa espacos
    // e tabs): compara com o que foi lido de volta, nao com o texto pedido,
    // senao o observador regrava para sempre.
    let pedido = "";
    let lido = "";
    const aplicar = () => {
      const titulo = `Página não encontrada | ${MARCA_APP}`;
      if (titulo === pedido && document.title === lido) return;
      document.title = titulo;
      pedido = titulo;
      lido = document.title;
    };
    aplicar();
    const observador = new MutationObserver(aplicar);
    observador.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observador.disconnect();
  }, [location.pathname]);

  // Etapa 184: em producao o 404 precisa chegar ao painel, nao so ao console.
  // Uma vez por caminho (StrictMode/remontagem nao duplicam o evento).
  useEffect(() => {
    if (registrarQuatroCentoEQuatro(location.pathname, location.state)) return;
    track("route_404", {
      path: padraoDaRota(location.pathname),
      referrer: referrerDeOrigem(document.referrer),
      source: (location.state as { from?: string } | null)?.from ? "interno" : "direto",
    });
  }, [location.pathname, location.state]);

  useEffect(() => {
    mainRef.current?.focus();
  }, [location.pathname]);

  if (import.meta.env.DEV) {
    console.warn("404 Error: User attempted to access non-existent route:", location.pathname);
  }

  // Link quebrado (e-mail antigo, push) quase sempre aponta para algo que
  // existe: a busca abre o painel de comandos ja preenchido com o que a pessoa
  // tentou abrir.
  const buscar = () => {
    const termo = decodeURIComponent(location.pathname.split("/").filter(Boolean).pop() ?? "").replace(/[-_]/g, " ");
    navigate(`/?busca=${encodeURIComponent(termo)}`);
  };

  return (
    <main
      id="main-content"
      ref={mainRef}
      tabIndex={-1}
      className="min-h-dvh flex items-center justify-center bg-background p-4 focus:outline-none"
    >
      <SEOHead
        title="Página não encontrada (404)"
        description="Erro 404: o endereco nao existe ou foi movido."
        noindex
      />
      <ErrorState
        variant="not-found"
        tituloComo="h1"
        title="Página não encontrada (404)"
        description="Este endereco nao existe ou foi movido. Se o link veio de uma mensagem antiga, a pagina pode ter ganhado outro nome."
        detail={caminhoPedido}
        homeTo="/"
        homeLabel="Ir para o início"
        className="min-h-0 w-full max-w-md"
      >
        {(destinoAntigo || sugestoes.length > 0) && (
          <div className="mt-6" data-testid="sugestoes-de-rota">
            <p className="text-caption uppercase tracking-wide text-muted-foreground mb-2">
              {destinoAntigo
                ? "Este endereço mudou de lugar"
                : sugestoes.length === 1
                  ? "Você quis dizer"
                  : "Talvez você procurasse"}
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              {destinoAntigo && (
                <Button asChild variant="secondary" size="sm" className="gap-2">
                  <Link to={destinoAntigo + location.search + location.hash}>Abrir {destinoAntigo}</Link>
                </Button>
              )}
              {sugestoes.map((sugestao) => (
                <Button key={sugestao.path} asChild variant="secondary" size="sm" className="gap-2">
                  <Link to={sugestao.path}>{sugestao.label}</Link>
                </Button>
              ))}
            </div>
          </div>
        )}
        <div className="mt-4 flex justify-center">
          <Button variant="outline" className="gap-2" onClick={buscar}>
            <Search className="w-4 h-4" aria-hidden />
            Buscar o que eu queria
          </Button>
          {canGoBack && <BackLink to="/" compacto onBack={goBack} />}
        </div>
      </ErrorState>
    </main>
  );
};

export default NotFound;
