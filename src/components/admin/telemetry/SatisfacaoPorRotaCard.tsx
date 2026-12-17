import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";

/**
 * Etapa 196: leitura do micro-feedback "Esta tela ajudou?" (`ux_feedback`).
 *
 * Mostra CES por rota (% de "ajudou") e os comentarios recentes. O autor NAO
 * aparece — o comentario e tratado como anonimo para o gestor.
 *
 * `n < 5` exibe "dados insuficientes" em vez de uma porcentagem enganosa.
 */

type LinhaFeedback = {
  route_pattern: string;
  ajudou: boolean;
  comentario: string | null;
  viewport: string | null;
  release: string | null;
  created_at: string;
};

const MINIMO_PARA_PORCENTAGEM = 5;

export function SatisfacaoPorRotaCard() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["ux_feedback", "por_rota"],
    queryFn: async () => {
      const { data: linhas, error } = await supabase
        .from("ux_feedback" as never)
        .select("route_pattern, ajudou, comentario, viewport, release, created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (linhas ?? []) as unknown as LinhaFeedback[];
    },
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Satisfação por tela</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-3/4" />
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Satisfação por tela</CardTitle>
          <CardDescription>Não foi possível carregar o feedback.</CardDescription>
        </CardHeader>
        <CardContent>
          <button type="button" className="text-sm underline" onClick={() => void refetch()}>
            Tentar de novo
          </button>
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Satisfação por tela</CardTitle>
          <CardDescription>
            Nenhuma resposta ainda. O convite "Esta tela ajudou?" aparece no rodapé das telas internas.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const porRota = new Map<string, { total: number; positivos: number }>();
  for (const linha of data) {
    const atual = porRota.get(linha.route_pattern) ?? { total: 0, positivos: 0 };
    atual.total += 1;
    if (linha.ajudou) atual.positivos += 1;
    porRota.set(linha.route_pattern, atual);
  }

  const ranking = [...porRota.entries()]
    .map(([rota, { total, positivos }]) => ({ rota, total, positivos }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const comentarios = data.filter((linha) => linha.comentario).slice(0, 20);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Satisfação por tela</CardTitle>
        <CardDescription>
          CES = % de pessoas que responderam "esta tela ajudou". Comentários são anônimos para o gestor.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <ul className="space-y-2">
          {ranking.map(({ rota, total, positivos }) => (
            <li key={rota} className="flex items-center justify-between gap-3 text-sm">
              <code className="truncate text-xs text-muted-foreground">{rota}</code>
              {total < MINIMO_PARA_PORCENTAGEM ? (
                <Badge variant="secondary">dados insuficientes ({total})</Badge>
              ) : (
                <Badge variant={positivos / total >= 0.7 ? "default" : "destructive"}>
                  {Math.round((positivos / total) * 100)}% · {total}
                </Badge>
              )}
            </li>
          ))}
        </ul>

        {comentarios.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Comentários recentes</h3>
            <ul className="space-y-2">
              {comentarios.map((linha, indice) => (
                <li key={`${linha.created_at}-${indice}`} className="rounded-lg border border-border/60 p-3 text-sm">
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <code>{linha.route_pattern}</code>
                    {linha.viewport && <span>· {linha.viewport}</span>}
                    {linha.release && <span>· {linha.release}</span>}
                  </div>
                  <p className="break-words">{linha.comentario}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
