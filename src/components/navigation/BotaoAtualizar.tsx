import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Anexo A10: atualizar a tela era só pelo gesto de puxar, que existe apenas no
 * celular e não tem equivalente para teclado ou leitor de tela. O botão usa o
 * mesmo `onAtualizar` do gesto (só as queries ativas da rota) e mostra o
 * resultado, inclusive a falha com nova tentativa.
 */
export function BotaoAtualizar({
  onAtualizar,
  className,
}: {
  onAtualizar: () => Promise<void>;
  className?: string;
}) {
  const [atualizando, setAtualizando] = useState(false);
  // No celular o gesto de puxar ja atualiza e o cabecalho da pagina nao mostra
  // icone (etapa 98). O botao existe para desktop, teclado e leitor de tela.
  const isMobile = useIsMobile();

  // Sem useCallback: a nova tentativa do aviso de erro chama a propria funcao.
  async function executar() {
    setAtualizando(true);
    try {
      await onAtualizar();
      toast({ title: "Tela atualizada", description: "Os dados desta tela foram recarregados." });
    } catch {
      toast({
        title: "Não foi possível atualizar",
        description: "Verifique a conexão e tente de novo.",
        variant: "destructive",
        action: {
          label: "Tentar de novo",
          onClick: () => void executar(),
        },
      });
    } finally {
      setAtualizando(false);
    }
  }

  if (isMobile) return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => void executar()}
      disabled={atualizando}
      aria-label="Atualizar dados desta tela"
      title="Atualizar dados desta tela"
      className={cn("gap-2 rounded-2xl", className)}
    >
      <RefreshCw className={cn("h-4 w-4 shrink-0", atualizando && "animate-spin")} aria-hidden />
      <span className="hidden sm:inline">{atualizando ? "Atualizando..." : "Atualizar"}</span>
    </Button>
  );
}
