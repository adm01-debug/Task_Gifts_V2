import { AlertCircle, Flame, Target, Users, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { TeamChallenges } from "@/components/ui/team-challenges";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/loading-state";
import { useMyTeamChallenges } from "@/hooks/useMyTeamChallenges";
import type { DesafioEmEquipe } from "@/services/teamChallengesService";

const ICONES: Record<string, LucideIcon> = {
  target: Target,
  zap: Zap,
  flame: Flame,
  users: Users,
};

function paraDesafioDoComponente(desafio: DesafioEmEquipe) {
  return {
    id: desafio.id,
    title: desafio.titulo,
    description: desafio.descricao,
    type: desafio.tipo,
    icon: ICONES[desafio.iconKey] ?? Target,
    target: desafio.alvo,
    current: desafio.atual,
    unit: desafio.unidade,
    xpReward: desafio.xpRecompensa,
    coinReward: desafio.moedasRecompensa,
    deadline: desafio.prazo,
    teamMembers: desafio.membros.map((membro) => ({
      id: membro.user_id,
      name: membro.nome,
      avatar: membro.avatar ?? undefined,
      contribution: membro.contribuicao,
      rank: membro.posicao,
      isMe: membro.isMe,
    })),
    myContribution: desafio.minhaContribuicao,
    teamName: desafio.nomeDaEquipe,
    teamRank: desafio.rankDaEquipe ?? undefined,
    totalTeams: desafio.totalDeEquipes,
  };
}

/**
 * Painel dos desafios colaborativos das equipes do usuário. Fica invisível
 * quando não há campanha ativa com equipe — o dashboard não ganha card vazio.
 */
export function TeamChallengesPanel() {
  const { data, isLoading, isError, refetch } = useMyTeamChallenges();

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <LoadingState message="Carregando desafios em equipe…" compact />
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="flex items-center justify-between gap-3 py-6">
          <div className="flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4" />
            Não foi possível carregar os desafios em equipe.
          </div>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Tentar novamente
          </Button>
        </CardContent>
      </Card>
    );
  }

  const desafios = data ?? [];
  if (desafios.length === 0) return null;

  return <TeamChallenges challenges={desafios.map(paraDesafioDoComponente)} />;
}
