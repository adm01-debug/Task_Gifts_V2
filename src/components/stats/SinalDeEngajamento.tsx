import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { TrendingUp, TrendingDown, Minus, ShieldAlert } from "lucide-react";
import type { EngagementTrend, PredictiveFeedback } from "@/services/predictiveFeedbackService";
import { formatNumber } from "@/lib/format";

const APARENCIA: Record<
  EngagementTrend,
  { titulo: string; classe: string; Icone: typeof TrendingUp }
> = {
  rising: { titulo: "Em alta", classe: "text-success", Icone: TrendingUp },
  stable: { titulo: "Estavel", classe: "text-muted-foreground", Icone: Minus },
  declining: { titulo: "Caindo", classe: "text-warning-strong", Icone: TrendingDown },
  critical: { titulo: "Critico", classe: "text-destructive", Icone: ShieldAlert },
};

/**
 * Card do sinal preditivo de engajamento. A conta fica em
 * `predictiveFeedbackService`, que e puro e ja testado; aqui so se apresenta
 * o resultado — inclusive quando ele chega zerado (usuario sem historico).
 */
export function SinalDeEngajamento({ feedback }: { feedback: PredictiveFeedback }) {
  const aparencia = APARENCIA[feedback.trend] ?? APARENCIA.stable;
  const { Icone } = aparencia;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icone className={`h-5 w-5 ${aparencia.classe}`} aria-hidden="true" />
          Sinal de engajamento
          <span className={`ml-auto text-sm font-semibold ${aparencia.classe}`}>
            {aparencia.titulo}
          </span>
        </CardTitle>
        <CardDescription>{feedback.headline}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <div className="mb-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold">{formatNumber(feedback.score)}</span>
            <span className="text-xs text-muted-foreground">
              confianca {Math.round(feedback.confidence * 100)}%
            </span>
          </div>
          <Progress
            value={feedback.score}
            aria-label={`Pontuacao de engajamento ${feedback.score} de 100`}
          />
        </div>
        {feedback.suggestions.length > 0 && (
          <ul className="space-y-1 text-sm text-muted-foreground">
            {feedback.suggestions.map((sugestao) => (
              <li key={sugestao} className="flex gap-2">
                <span aria-hidden="true">•</span>
                {sugestao}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
