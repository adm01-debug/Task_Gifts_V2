import { forwardRef } from "react";
import { motion } from "framer-motion";
import { Swords, Check, X, Zap, Timer, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DuelWithProfiles } from "@/services/duelsService";
import { formatDistanceToNow, differenceInSeconds } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useRealceDeNotificacao } from "@/hooks/useDestaqueDeNotificacao";
import { formatNumber } from "@/lib/format";

interface DuelCardProps {
  duel: DuelWithProfiles;
  userId: string;
  onAccept?: () => void;
  onDecline?: () => void;
  onCancel?: () => void;
  onSettle?: () => void;
  pendingAction?: { duelId: string; type: 'accept' | 'decline' | 'cancel' | 'settle' } | null;
}

export const DuelCard = forwardRef<HTMLDivElement, DuelCardProps>(({ duel, userId, onAccept, onDecline, onCancel, onSettle, pendingAction }, ref) => {
  const isThisDuelPending = pendingAction?.duelId === duel.id;
  const isAccepting = isThisDuelPending && pendingAction?.type === 'accept';
  const isDeclining = isThisDuelPending && pendingAction?.type === 'decline';
  const isCancelling = isThisDuelPending && pendingAction?.type === 'cancel';
  const isSettling = isThisDuelPending && pendingAction?.type === 'settle';
  const isChallenger = duel.challenger_id === userId;
  const opponent = isChallenger ? duel.opponent : duel.challenger;
  const myXpGained = isChallenger ? duel.challenger_xp_gained : duel.opponent_xp_gained;
  const opponentXpGained = isChallenger ? duel.opponent_xp_gained : duel.challenger_xp_gained;

  const getTimeRemaining = () => {
    if (!duel.ends_at) return null;
    const remaining = differenceInSeconds(new Date(duel.ends_at), new Date());
    if (remaining <= 0) return "Encerrado";
    const hours = Math.floor(remaining / 3600);
    const minutes = Math.floor((remaining % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  // Passou do prazo e ainda está `active`: falta encerrar e pagar o prêmio.
  const prazoVencido = duel.status === 'active' && !!duel.ends_at
    && differenceInSeconds(new Date(duel.ends_at), new Date()) <= 0;

  const getStatusColor = () => {
    switch (duel.status) {
      case 'pending': return 'bg-warning/20 text-warning-strong border-warning/30';
      case 'accepted': return 'bg-primary/20 text-primary border-primary/30';
      case 'active': return 'bg-success/20 text-success border-success/30';
      case 'completed': return 'bg-secondary/20 text-secondary border-secondary/30';
      case 'declined': return 'bg-destructive/20 text-destructive border-destructive/30';
      case 'cancelled': return 'bg-muted text-muted-foreground border-muted';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getStatusLabel = () => {
    switch (duel.status) {
      case 'pending': return isChallenger ? 'Aguardando' : 'Desafio Recebido';
      case 'accepted': return 'Iniciando...';
      case 'active': return 'Em Andamento';
      case 'completed': return duel.winner_id === userId ? 'Vitória!' : duel.winner_id ? 'Derrota' : 'Empate';
      case 'declined': return 'Recusado';
      case 'cancelled': return 'Cancelado';
      default: return duel.status;
    }
  };

  const isWinner = duel.status === 'completed' && duel.winner_id === userId;
  const { realcado, atributos } = useRealceDeNotificacao('duel', duel.id);

  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
      data-destaque={atributos["data-destaque"]}
      className={`relative flex h-full flex-col p-5 rounded-2xl border bg-card overflow-hidden transition-shadow ${isWinner ? 'border-gold/50 shadow-[0_0_30px_hsl(var(--gold)/0.2)]' : 'border-border'} ${realcado ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}>
      {isWinner && <div className="absolute inset-0 bg-gradient-to-br from-gold/10 via-transparent to-transparent pointer-events-none" />}
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-4">
          <div className={`px-3 py-1 rounded-full text-xs font-semibold border ${getStatusColor()}`}>{getStatusLabel()}</div>
          {duel.status === 'active' && <div className="flex items-center gap-1 text-sm text-muted-foreground"><Timer className="w-4 h-4" /><span>{getTimeRemaining()}</span></div>}
        </div>

        <div className="flex items-center gap-4 mb-4">
          <div className="min-w-0 flex-1 text-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-muted flex items-center justify-center text-base font-semibold text-foreground mb-2">
              {isChallenger ? duel.challenger?.display_name?.charAt(0).toUpperCase() : duel.opponent?.display_name?.charAt(0).toUpperCase()}
            </div>
            <p className="text-sm font-medium truncate">Você</p>
            {(duel.status === 'active' || duel.status === 'completed') && <p className="text-lg font-bold text-xp">+{myXpGained} XP</p>}
          </div>
          <div className="relative">
            <motion.div animate={duel.status === 'active' ? { scale: [1, 1.1, 1] } : {}} transition={{ repeat: Infinity, duration: 2 }} className="w-12 h-12 rounded-full bg-gradient-to-br from-destructive to-warning flex items-center justify-center">
              <Swords className="w-6 h-6 text-white" />
            </motion.div>
          </div>
          <div className="min-w-0 flex-1 text-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-muted flex items-center justify-center text-base font-semibold text-foreground mb-2">{opponent?.display_name?.charAt(0).toUpperCase() || "?"}</div>
            <p className="text-sm font-medium truncate">{opponent?.display_name || "Oponente"}</p>
            {(duel.status === 'active' || duel.status === 'completed') ? <p className="text-lg font-bold text-xp">+{opponentXpGained} XP</p> : <p className="text-xs text-muted-foreground">Nível {opponent?.level || 1}</p>}
          </div>
        </div>

        {duel.status === 'active' && (
          <div className="mb-4">
            <div className="h-3 rounded-full bg-muted overflow-hidden flex">
              <motion.div initial={{ width: "50%" }} animate={{ width: `${myXpGained + opponentXpGained > 0 ? (myXpGained / (myXpGained + opponentXpGained)) * 100 : 50}%` }} className="h-full bg-gradient-to-r from-primary to-secondary" />
              <motion.div initial={{ width: "50%" }} animate={{ width: `${myXpGained + opponentXpGained > 0 ? (opponentXpGained / (myXpGained + opponentXpGained)) * 100 : 50}%` }} className="h-full bg-gradient-to-r from-accent to-warning" />
            </div>
          </div>
        )}

        <div className="flex items-center justify-center gap-4 mb-4 text-sm">
          <div className="flex items-center gap-1"><Zap className="w-4 h-4 text-xp" /><span className="font-semibold">{formatNumber(duel.xp_reward)} XP</span></div>
          <div className="flex items-center gap-1"><span className="text-gold">🪙</span><span className="font-semibold">{formatNumber(duel.coin_reward)}</span></div>
        </div>

        {duel.message && <p className="break-words line-clamp-3 text-sm text-muted-foreground text-center mb-4">"{duel.message}"</p>}

        {duel.status === 'pending' && !isChallenger && onAccept && onDecline && (
          <div className="flex gap-2">
            <Button onClick={onAccept} variant="success" className="flex-1" disabled={isAccepting || isDeclining}>
              {isAccepting ? <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }} className="w-4 h-4 border-2 border-current border-t-transparent rounded-full mr-2" /> : <Check className="w-4 h-4 mr-2" />}
              {isAccepting ? "Aceitando..." : "Aceitar"}
            </Button>
            <Button onClick={onDecline} variant="outline" className="flex-1 border-destructive text-destructive hover:bg-destructive/10" disabled={isAccepting || isDeclining}><X className="w-4 h-4 mr-2" />Recusar</Button>
          </div>
        )}

        {duel.status === 'pending' && isChallenger && onCancel && (
          <Button onClick={onCancel} variant="outline" className="w-full" disabled={isCancelling}>{isCancelling ? "Cancelando..." : "Cancelar Desafio"}</Button>
        )}

        {prazoVencido && onSettle && (
          <Button onClick={onSettle} className="w-full gap-2" disabled={isSettling}>
            <Trophy className="w-4 h-4" />
            {isSettling ? "Encerrando..." : "Encerrar e ver o resultado"}
          </Button>
        )}

        <p className="text-xs text-muted-foreground text-center mt-3">{formatDistanceToNow(new Date(duel.created_at), { addSuffix: true, locale: ptBR })}</p>
      </div>
    </motion.div>
  );
});
DuelCard.displayName = "DuelCard";
