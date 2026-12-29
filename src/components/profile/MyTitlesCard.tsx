import { useMyTitles } from "@/hooks/useGamificationAppearance";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Award, Clock } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Títulos que a pessoa já recebeu (nível, conquista, evento ou concedido pela
 * gestão). O serviço já existia e a tela de admin já concedia; faltava o dono
 * do título ver o que tem — por isso este card.
 */
export function MyTitlesCard() {
  const { data, isLoading } = useMyTitles();

  const hoje = new Date();
  const titulos = (data ?? []).filter((t) => t.is_active !== false);
  const vigentes = titulos.filter((t) => !t.expires_at || new Date(t.expires_at) >= hoje);
  const vencidos = titulos.filter((t) => t.expires_at && new Date(t.expires_at) < hoje);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Meus títulos</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-16 w-full rounded-xl" />
        </CardContent>
      </Card>
    );
  }

  if (titulos.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Meus títulos</CardTitle>
          <CardDescription>
            Ainda não há nenhum. Títulos vêm de nível, conquistas, eventos e reconhecimento da gestão.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const linha = (titulo: (typeof titulos)[number], expirado: boolean) => (
    <li
      key={titulo.id}
      className={cn(
        "flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2",
        expirado && "opacity-60",
      )}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        aria-hidden
      >
        <Award className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          {titulo.title?.prefix ? `${titulo.title.prefix} ` : ""}
          {titulo.title?.name ?? "Título removido"}
          {titulo.title?.suffix ? ` ${titulo.title.suffix}` : ""}
        </p>
        <p className="text-xs text-muted-foreground">
          {titulo.earned_at
            ? `Recebido em ${new Date(titulo.earned_at).toLocaleDateString("pt-BR")}`
            : "Sem data de recebimento"}
          {expirado && titulo.expires_at
            ? ` · venceu em ${new Date(titulo.expires_at).toLocaleDateString("pt-BR")}`
            : ""}
        </p>
      </div>
      {expirado && (
        <span className="flex items-center gap-1 text-caption font-semibold text-muted-foreground">
          <Clock className="h-3 w-3" aria-hidden /> Vencido
        </span>
      )}
    </li>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Meus títulos</CardTitle>
          <CardDescription>
            {vigentes.length} em uso
            {vencidos.length > 0 ? ` · ${vencidos.length} vencido${vencidos.length > 1 ? "s" : ""}` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {vigentes.map((t) => linha(t, false))}
            {vencidos.map((t) => linha(t, true))}
          </ul>
        </CardContent>
      </Card>
    </motion.div>
  );
}