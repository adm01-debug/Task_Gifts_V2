import { memo, type MouseEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHapticFeedback } from "@/hooks/useHaptics";
import { useBreadcrumbLabels } from "@/contexts/BreadcrumbLabelContext";
import { encontrarRota } from "@/lib/routes";
import { destinoRegistrado } from "@/lib/voltarPara";
import { useNavigationGuardContext } from "@/contexts/NavigationGuardContext";
import { useViewTransition } from "@/hooks/useViewTransition";

interface BackLinkProps {
  /** Destino do Voltar. Sem ele, usa o pai da tela no manifesto de rotas. */
  to?: string;
  /** Rotulo do destino ("Webhooks"). Vira "Voltar para Webhooks". */
  label?: string;
  /** Rotulo completo, quando "Voltar para X" nao serve. */
  children?: ReactNode;
  /** Mostra so a seta + "Voltar" (desktop), mantendo o nome do destino no aria-label. */
  compacto?: boolean;
  className?: string;
  /** Voltar da propria tela (ex.: fechar modulo aberto por ?modulo=). */
  onBack?: () => void;
}

/**
 * Voltar padrao do app: mesmo icone, mesma posicao, alvo de toque >= 44px.
 *
 * O destino vem do manifesto de rotas (src/lib/routes.ts), entao breadcrumb e
 * Voltar nunca divergem. A navegacao e feita pelo link (PUSH), que e previsivel
 * e mantem a URL compartilhavel; o botao Voltar do navegador continua intacto.
 */
export const BackLink = memo(function BackLink({ to, label, children, compacto = false, className, onBack }: BackLinkProps) {
  const location = useLocation();
  const { registrados } = useBreadcrumbLabels() ?? {};
  const haptic = useHapticFeedback();
  const { tentarSaida } = useNavigationGuardContext();
  // Voltar entre telas usa a View Transitions API (fallback: navegacao normal).
  const navigate = useViewTransition();

  const rota = encontrarRota(location.pathname)?.rota;
  // `to` explicito da pagina vence; depois a origem registrada ao navegar.
  const registrado = to ? null : destinoRegistrado(location.state);
  const destino = to ?? registrado ?? rota?.parent ?? "/";
  const nomeDoDestino =
    label ??
    (registrado ? encontrarRota(registrado)?.rota.label : undefined) ??
    rota?.backLabel ??
    registrados?.[destino] ??
    encontrarRota(destino)?.rota.label;
  const rotulo =
    typeof children === "string"
      ? children
      : nomeDoDestino && nomeDoDestino !== "Dashboard"
        ? `Voltar para ${nomeDoDestino}`
        : "Voltar";
  const texto = children ?? (compacto ? "Voltar" : rotulo);

  const handleClick = (evento: MouseEvent<HTMLAnchorElement>) => {
    // Clique com modificador abre em nova aba: nao haptic, nao intercepta.
    if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey || evento.button !== 0) return;
    haptic.buttonPress();
    // Tela com alteracoes nao salvas aberta (etapa 20): a guarda decide, e o
    // link nao pode seguir por conta propria.
    if (tentarSaida()) {
      evento.preventDefault();
      return;
    }
    // `onBack` e a saida da propria tela (ex.: fechar modulo aberto por
    // ?modulo=). Ela manda: fechar o modulo nao pode empilhar outra rota. O
    // link continua valido para abrir em nova aba (ver saída acima).
    if (onBack) {
      evento.preventDefault();
      onBack();
      return;
    }
    // Voltar usa o historico da aplicacao (POP), entao o Voltar do navegador
    // continua coerente e o cache de rota (etapa 30) e reaproveitado. Quem
    // entrou direto (deep link) nao tem para onde voltar: cai no destino.
    evento.preventDefault();
    if ((window.history.state?.idx ?? 0) > 0) {
      navigate(-1);
      return;
    }
    navigate(destino);
  };

  return (
    <Link
      to={destino}
      onClick={handleClick}
      className={cn(
        // min-h-11: alvo de toque de 44px no celular (WCAG 2.5.8).
        "inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2",
        "text-sm font-medium text-muted-foreground",
        "hover:bg-muted/60 hover:text-foreground transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
      aria-label={rotulo}
    >
      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{texto}</span>
    </Link>
  );
});
