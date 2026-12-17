import { useLocation, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { UserX, ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { profilesService } from "@/services/profilesService";
import { levelProgress } from "@/lib/levels";
import { formatNumber } from "@/lib/format";

/**
 * Perfil de outra pessoa, aberto pela busca global (`/profile?user=<id>`).
 *
 * Antes, escolher "Marina" na busca abria o perfil de QUEM ESTAVA BUSCANDO -
 * parecia bug. Aqui aparece a identidade publica de quem foi escolhido (nome,
 * avatar, nivel, XP, streaks) e um Voltar para a tela de origem, sem expor
 * email nem as configuracoes pessoais do proprio usuario.
 */
export function PerfilDeOutraPessoa({ userId }: { userId: string }) {
  const location = useLocation();
  const voltarPara = `${location.pathname}${location.search}`;

  const { data: perfil, isLoading } = useQuery({
    queryKey: ["profile-publico", userId],
    queryFn: () => profilesService.getById(userId),
    enabled: !!userId,
  });

  const progresso = levelProgress(perfil?.xp ?? 0, perfil?.level ?? 1);

  if (isLoading) {
    return <Card className="h-48 animate-pulse bg-muted/50" aria-busy="true" aria-label="Carregando perfil" />;
  }

  if (!perfil) {
    return (
      <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
        <UserX className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <h2 className="text-lg font-semibold">Perfil não encontrado</h2>
        <p className="text-sm text-muted-foreground">
          A pessoa pode ter saído da empresa ou o link estar incompleto.
        </p>
        <Button asChild variant="outline" className="gap-2">
          <Link to="/leagues">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Ver o ranking de ligas
          </Link>
        </Button>
      </Card>
    );
  }

  return (
    <Card className="glass rounded-3xl border-border p-8">
      <div className="flex flex-col items-center gap-6 md:flex-row">
        <div
          className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 to-secondary/30 text-3xl font-bold"
          aria-hidden="true"
        >
          {(perfil.display_name || "J").slice(0, 1).toUpperCase()}
        </div>
        <div className="flex-1 text-center md:text-left">
          <h2 className="text-2xl font-bold">{perfil.display_name || "Jogador"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Nível {perfil.level ?? 1} · {formatNumber(perfil.xp ?? 0)} XP
          </p>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${progresso.percent}%` }}
              role="progressbar"
              aria-valuenow={Math.round(progresso.percent)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progresso para o próximo nível"
            />
          </div>
        </div>
        <div className="flex gap-6 text-center">
          <div>
            <p className="text-lg font-bold">{perfil.streak ?? 0}</p>
            <p className="text-xs text-muted-foreground">Streak</p>
          </div>
          <div>
            <p className="text-lg font-bold">{perfil.best_streak ?? 0}</p>
            <p className="text-xs text-muted-foreground">Melhor streak</p>
          </div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2 md:justify-start">
        <Button asChild variant="outline" size="sm" className="gap-2">
          <Link to="/leagues">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Ver ranking
          </Link>
        </Button>
        <span className="sr-only">Perfil de {perfil.display_name || "jogador"}, aberto de {voltarPara}</span>
      </div>
    </Card>
  );
}