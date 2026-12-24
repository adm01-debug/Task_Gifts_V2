import { motion, AnimatePresence } from "framer-motion";
import { useCelebrations } from "@/hooks/useCelebrations";
import { useAuth } from "@/hooks/useAuth";
import { Cake, Award, PartyPopper } from "lucide-react";
import { useMemo, useState } from "react";
import { CloseButton } from "@/components/ui/close-button";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";

const CELEBRACOES_VISIVEIS = 2;

const DISMISSED_STORAGE_KEY = "celebrations-banner-dismissed";

function hojeISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function lerDismissidosPersistidos(): Set<string> {
  try {
    const bruto = localStorage.getItem(DISMISSED_STORAGE_KEY);
    if (!bruto) return new Set();
    const parsed = JSON.parse(bruto) as { data?: string; ids?: string[] };
    if (parsed.data !== hojeISO() || !Array.isArray(parsed.ids)) return new Set();
    return new Set(parsed.ids);
  } catch {
    return new Set();
  }
}

function gravarDismissidosPersistidos(ids: Set<string>): void {
  try {
    localStorage.setItem(
      DISMISSED_STORAGE_KEY,
      JSON.stringify({ data: hojeISO(), ids: [...ids] }),
    );
  } catch {
    // localStorage indisponível (modo privado, quota) — degrada para sessão apenas em memória
  }
}

const CELEBRATION_ICONS: Record<string, React.ReactNode> = {
  birthday: <Cake className="h-5 w-5" />,
  anniversary: <Award className="h-5 w-5" />,
  promotion: <PartyPopper className="h-5 w-5" />,
  achievement: <Award className="h-5 w-5" />,
};

export function CelebrationsBanner() {
  const { todayCelebrations, claimReward, isClaimingReward } = useCelebrations();
  const { user } = useAuth();
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() =>
    lerDismissidosPersistidos(),
  );

  const [expandido, setExpandido] = useState(false);

  const visibleCelebrations = useMemo(
    () => todayCelebrations.filter((c) => !dismissedIds.has(c.id)),
    [todayCelebrations, dismissedIds],
  );

  if (visibleCelebrations.length === 0) return null;

  // Cada faixa ocupava ~100 px; sem teto, 12 celebracoes empurravam o bonus
  // diario e as missoes para fora da primeira tela.
  const celebrationsNaTela = expandido
    ? visibleCelebrations
    : visibleCelebrations.slice(0, CELEBRACOES_VISIVEIS);
  const ocultas = visibleCelebrations.length - celebrationsNaTela.length;

  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => {
      const next = new Set([...prev, id]);
      gravarDismissidosPersistidos(next);
      return next;
    });
  };

  return (
    <div className="space-y-2">
      <AnimatePresence>
        {celebrationsNaTela.map((celebration, index) => (
          <motion.div
            key={celebration.id}
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 100, scale: 0.95 }}
            transition={{ delay: index * 0.1 }}
            className="relative overflow-hidden rounded-lg border border-border bg-card p-3"
          >
            <div className="relative flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                {CELEBRATION_ICONS[celebration.celebration_type] || (
                  <PartyPopper className="h-5 w-5" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="text-bloco truncate">{celebration.title}</h3>
                {celebration.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2 break-words">
                    {celebration.description}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted-foreground tabular-nums">
                  <span>+{formatNumber(celebration.xp_reward)} XP</span>
                  <span>•</span>
                  <span>+{formatNumber(celebration.coin_reward)} moedas</span>
                </div>
                {celebration.user_id === user?.id && (
                  celebration.reward_granted_at ? (
                    <p className="text-caption mt-1 text-muted-foreground">Prêmio já creditado</p>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-2"
                      disabled={isClaimingReward}
                      onClick={() => claimReward(celebration.id)}
                    >
                      Resgatar prêmio
                    </Button>
                  )
                )}
              </div>

              <CloseButton onClick={() => handleDismiss(celebration.id)} />
            </div>

          </motion.div>
        ))}
      </AnimatePresence>

      {(ocultas > 0 || expandido) && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={() => setExpandido((atual) => !atual)}
          aria-expanded={expandido}
        >
          {expandido ? "Mostrar menos" : `Ver mais ${ocultas}`}
        </Button>
      )}
    </div>
  );
}
