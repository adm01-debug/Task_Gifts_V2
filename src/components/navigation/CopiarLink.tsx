import { useCallback, useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

/**
 * Botao "Copiar link" do cabecalho: pega a URL atual (com aba, filtros e item
 * aberto) para colar no Teams/WhatsApp. No celular tenta a share sheet do
 * sistema primeiro; sem ela (ou se a pessoa cancelar), copia.
 */
export function CopiarLink({ className }: { className?: string }) {
  const { toast } = useToast();
  const [copiado, setCopiado] = useState(false);

  const copiar = useCallback(async () => {
    const url = window.location.href;
    const titulo = document.title || "Task Gifts";
    try {
      if (navigator.share) {
        await navigator.share({ title: titulo, url });
        return;
      }
    } catch (erro) {
      // Cancelar a share sheet rejeita com AbortError: nao e falha ao copiar.
      if (erro instanceof Error && erro.name === "AbortError") return;
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error("sem clipboard");
      }
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
      toast({ title: "Link copiado", description: "Cole em qualquer conversa." });
    } catch {
      toast({
        title: "Não foi possível copiar",
        description: "Selecione a barra de endereços e copie o link manualmente.",
        variant: "destructive",
      });
    }
  }, [toast]);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={copiar}
      aria-label="Copiar link desta tela"
      title="Copiar link desta tela"
      className={cn("gap-2 rounded-2xl", className)}
    >
      {copiado ? <Check className="w-4 h-4 text-primary" /> : <Link2 className="w-4 h-4" />}
      <span className="hidden sm:inline">{copiado ? "Copiado" : "Copiar link"}</span>
      <Share2 className="w-4 h-4 sm:hidden" aria-hidden="true" />
    </Button>
  );
}
