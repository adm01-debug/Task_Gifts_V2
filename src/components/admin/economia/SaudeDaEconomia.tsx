import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { formatNumber } from "@/lib/format";
import {
  recommendBalancing,
  type EconomyHealth,
  type XpDistributionSample,
} from "@/services/xpBalancingService";

const ROTULO: Record<EconomyHealth, { texto: string; variante: "default" | "secondary" | "destructive" | "outline" }> = {
  healthy: { texto: "Saudável", variante: "default" },
  inflated: { texto: "Inflacionada", variante: "destructive" },
  stagnant: { texto: "Estagnada", variante: "secondary" },
  unbalanced: { texto: "Desequilibrada", variante: "outline" },
};

const fmtMultiplicador = (v: number) => `${v.toFixed(2)}x`;
const fmtPercentual = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(0)}%`;

// `last_sign_in_at` vem do Auth; usamos `updated_at` do perfil como proxy de
// atividade para nao paginar a Admin API inteira dentro do navegador.
async function carregarAmostras(): Promise<XpDistributionSample[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, xp, level, created_at")
    .order("xp", { ascending: false })
    .limit(1000);
  if (error) throw error;
  const hoje = Date.now();
  return (data ?? []).map((p) => ({
    userId: p.id,
    xp: Math.max(0, p.xp ?? 0),
    level: p.level ?? 1,
    daysActive: p.created_at
      ? Math.max(1, Math.floor((hoje - new Date(p.created_at).getTime()) / 86400000) + 1)
      : 1,
  }));
}

/**
 * Painel de saúde da economia de XP (Anexo A / A13 — o motor existia e nenhum
 * ecrã o mostrava). Só lê: as recomendações são sugestão para o admin decidir,
 * nunca são aplicadas automaticamente.
 */
export function SaudeDaEconomia() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["economia-xp-saude"],
    queryFn: carregarAmostras,
    staleTime: 5 * 60_000,
  });

  if (isLoading) return <Skeleton className="h-72 w-full" />;

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Saúde da economia</CardTitle>
          <CardDescription>Não foi possível carregar a distribuição de XP.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const amostras = data ?? [];
  const recomendacao = recommendBalancing(amostras);
  const saude = ROTULO[recomendacao.health] ?? ROTULO.unbalanced;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Saúde da economia
          <Badge variant={saude.variante}>{saude.texto}</Badge>
        </CardTitle>
        <CardDescription>
          Base analisada: {formatNumber(amostras.length)} colaboradores. Somente leitura — as
          sugestões abaixo são para decisão do administrador.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { rotulo: "Gini", valor: recomendacao.gini.toFixed(2) },
            { rotulo: "XP mediano", valor: formatNumber(recomendacao.medianXp) },
            { rotulo: "XP médio", valor: formatNumber(recomendacao.meanXp) },
            { rotulo: "XP por dia ativo", valor: formatNumber(Math.round(recomendacao.xpPerActiveDay)) },
          ].map((item) => (
            <div key={item.rotulo} className="rounded-lg border border-border/60 p-3">
              <p className="text-xs text-muted-foreground">{item.rotulo}</p>
              <p className="text-xl font-bold">{item.valor}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            { rotulo: "Multiplicador de missões", valor: fmtMultiplicador(recomendacao.questMultiplierSuggestion) },
            { rotulo: "Multiplicador de penalidades", valor: fmtMultiplicador(recomendacao.penaltyMultiplierSuggestion) },
            { rotulo: "Ajuste de preço da loja", valor: fmtPercentual(recomendacao.shopPriceAdjustment) },
          ].map((item) => (
            <div key={item.rotulo} className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">{item.rotulo}</p>
              <p className="text-lg font-semibold">{item.valor}</p>
            </div>
          ))}
        </div>

        {recomendacao.rationale.length > 0 && (
          <ul className="space-y-1 text-sm text-muted-foreground">
            {recomendacao.rationale.map((motivo) => (
              <li key={motivo} className="flex gap-2">
                <span aria-hidden="true">•</span>
                {motivo}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
