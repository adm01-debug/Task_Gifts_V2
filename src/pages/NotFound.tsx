import { useEffect, useMemo } from "react";
import { useLocation, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Home, ArrowLeft, Search } from "lucide-react";
import { tituloDaRota } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { SEOHead } from "@/components/SEOHead";
import { rotasSemelhantes } from "@/lib/rotaSemelhante";
import { useSmartBack } from "@/hooks/useNavigationHelpers";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { goBack, canGoBack } = useSmartBack("/");
  // window.history.back() não faz nada quando o 404 é a primeira página da aba
  // (link compartilhado, push, atalho) e, quando faz, pode sair do app.
  const sugestoes = useMemo(() => rotasSemelhantes(location.pathname, 3), [location.pathname]);
  const caminhoPedido = location.pathname + location.search;

  // Título da aba: a rota não existe no manifesto, então sem isto o 404
  // herdaria o título da tela anterior (ou "Task Gifts" puro).
  useEffect(() => {
    document.title = tituloDaRota(location.pathname, "Página não encontrada");
    // O useRouteTitle roda antes e não conhece esta rota; o SEOHead só cuida
    // das metatags (og/twitter), por isso o title é aplicado aqui.
  }, [location.pathname]);

  // Log 404 only in development
  if (import.meta.env.DEV) {
    console.warn("404 Error: User attempted to access non-existent route:", location.pathname);
  }

  // Link quebrado (e-mail antigo, push) quase sempre aponta para algo que
  // existe: a busca abre o painel de comandos já preenchido com o que a pessoa
  // tentou abrir.
  const buscar = () => {
    const termo = decodeURIComponent(location.pathname.split("/").filter(Boolean).pop() ?? "").replace(/[-_]/g, " ");
    navigate(`/?busca=${encodeURIComponent(termo)}`);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <SEOHead
        title="Página não encontrada"
        description="O endereço não existe ou foi movido. Veja sugestões de páginas parecidas."
        noindex
      />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-md"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", delay: 0.1 }}
          className="mx-auto w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mb-6"
        >
          <Search className="w-12 h-12 text-primary" />
        </motion.div>

        <motion.h1
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="text-6xl font-bold text-primary mb-4"
        >
          404
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="text-xl font-semibold text-foreground mb-2"
        >
          Página não encontrada
        </motion.p>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="text-muted-foreground mb-4"
        >
          Não achamos este endereço. Ele pode ter sido movido ou o link está incompleto.
        </motion.p>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45 }}
          className="font-mono text-xs text-muted-foreground/80 break-all mb-4"
        >
          {caminhoPedido}
        </motion.p>

        {sugestoes.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.48 }}
            className="mb-6"
            data-testid="sugestoes-de-rota"
          >
            <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2">
              {sugestoes.length === 1 ? "Você quis dizer" : "Talvez você procurasse"}
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              {sugestoes.map((sugestao) => (
                <Button key={sugestao.path} asChild variant="secondary" size="sm" className="gap-2">
                  <Link to={sugestao.path}>{sugestao.label}</Link>
                </Button>
              ))}
            </div>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="flex flex-col sm:flex-row gap-3 justify-center"
        >
          <Button asChild variant="default" className="gap-2">
            <Link to="/">
              <Home className="w-4 h-4" />
              Ir para o Dashboard
            </Link>
          </Button>
          <Button variant="outline" className="gap-2" onClick={buscar}>
            <Search className="w-4 h-4" />
            Buscar o que eu queria
          </Button>
          {canGoBack && (
            <Button variant="outline" className="gap-2" onClick={goBack}>
              <ArrowLeft className="w-4 h-4" />
              Voltar
            </Button>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
};

export default NotFound;
