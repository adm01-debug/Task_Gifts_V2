import { useMemo } from "react";
import { Flame, Rocket, Shield, Sparkles, Star, Timer, TrendingUp, Zap, type LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { PowerUps, type PowerUp } from "@/components/ui/power-ups";
import { useActivePowerUp, useActivatePowerUp, usePowerUpCatalog } from "@/hooks/usePowerUps";
import type { ActivePowerUp, PowerUpCatalogItem } from "@/services/powerUpService";

/** O catalogo guarda o nome do icone; a tela precisa do componente. */
const ICONES: Record<string, LucideIcon> = {
  Zap,
  Rocket,
  Sparkles,
  Shield,
  TrendingUp,
  Timer,
  Star,
  Flame,
};

function iconeDe(nome: string): LucideIcon {
  return ICONES[nome] ?? Zap;
}

function toPowerUp(item: PowerUpCatalogItem): PowerUp {
  return {
    id: item.slug,
    name: item.name,
    description: item.description,
    icon: iconeDe(item.icon),
    multiplier: item.multiplier,
    duration: item.duration_minutes,
    color: item.color,
    gradient: item.gradient,
    cost: item.cost_coins,
  };
}

function toActivePowerUp(ativo: ActivePowerUp): PowerUp {
  return {
    id: ativo.slug,
    name: ativo.name,
    description: ativo.description,
    icon: iconeDe(ativo.icon),
    multiplier: Number(ativo.multiplier),
    duration: ativo.duration_minutes,
    color: ativo.color,
    gradient: ativo.gradient,
    cost: 0,
    isActive: true,
    remainingTime: ativo.remaining_seconds,
  };
}

interface PowerUpsPanelProps {
  userCoins: number;
}

/**
 * Aba "Power-Ups" da Loja. O componente visual (`ui/power-ups`) veio do
 * template inicial sem nenhum backend; aqui ele recebe o catalogo real de
 * `public.power_ups`, o saldo de moedas do perfil e ativa pela RPC
 * `activate_power_up`, que debita as moedas no servidor.
 */
export function PowerUpsPanel({ userCoins }: PowerUpsPanelProps) {
  const { data: catalogo, isLoading, isError, refetch } = usePowerUpCatalog();
  const { data: ativo } = useActivePowerUp();
  const ativacao = useActivatePowerUp();

  const disponiveis = useMemo(() => (catalogo ?? []).map(toPowerUp), [catalogo]);
  const powerUpAtivo = useMemo(() => (ativo ? toActivePowerUp(ativo) : null), [ativo]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="py-12">
        <ErrorState
          variant="error"
          compact
          title="Falha ao carregar os power-ups"
          description="Não foi possível buscar o catálogo agora."
          onRetry={() => { void refetch(); }}
        />
      </div>
    );
  }

  if (disponiveis.length === 0) {
    return (
      <div className="py-20">
        <EmptyState
          icon={Zap}
          title="Sem power-ups disponíveis"
          description="Nenhum power-up está ativo no catálogo neste momento."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PowerUps
        availablePowerUps={disponiveis}
        userCoins={userCoins}
        activePowerUp={powerUpAtivo}
        onActivate={(powerUp) => ativacao.mutate(powerUp.id)}
      />
      <p className="text-caption text-muted-foreground font-medium leading-relaxed">
        O multiplicador vale para todo XP recebido enquanto durar e não se soma ao combo do dia:
        quando você já tem combo maior, vale o combo. As moedas são debitadas na hora da ativação
        e não são devolvidas.
      </p>
    </div>
  );
}
