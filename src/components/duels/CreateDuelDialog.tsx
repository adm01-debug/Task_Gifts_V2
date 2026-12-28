import { useState, forwardRef } from "react";
import { motion } from "framer-motion";
import { Clock, Check, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePotentialOpponents, useCreateDuel } from "@/hooks/useDuels";
import { formatNumber } from "@/lib/format";
import { EmptyState } from "@/components/ui/empty-state";

interface CreateDuelDialogProps {
  userId: string;
  onClose: () => void;
  /** Oponente ja' escolhido no link (?oponente=<id>): abre o duelo direcionado. */
  oponenteInicial?: string | null;
}

export const CreateDuelDialog = forwardRef<HTMLDivElement, CreateDuelDialogProps>(({ userId, onClose, oponenteInicial }, ref) => {
  const [selectedOpponent, setSelectedOpponent] = useState<string | null>(oponenteInicial ?? null);
  const [message, setMessage] = useState("");
  const [duration, setDuration] = useState(24);

  const { data: opponents, isLoading } = usePotentialOpponents(userId);
  const createDuel = useCreateDuel();

  const handleCreate = () => {
    if (!selectedOpponent) return;
    createDuel.mutate({ challengerId: userId, opponentId: selectedOpponent, durationHours: duration, message: message || undefined }, { onSuccess: onClose });
  };

  return (
    <div className="space-y-6">
      <div>
        <span id="duelo-duracao" className="text-sm font-medium mb-2 block">Duração do duelo</span>
        <div role="group" aria-labelledby="duelo-duracao" className="grid grid-cols-3 gap-2">
          {[12, 24, 48].map(hours => (
            <Button key={hours} variant={duration === hours ? "default" : "outline"} onClick={() => setDuration(hours)} className="flex items-center gap-2"><Clock className="w-4 h-4" />{hours}h</Button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="duelo-mensagem" className="text-sm font-medium mb-2 block">Mensagem (opcional)</label>
        <Input id="duelo-mensagem" placeholder="Prepare-se para perder! 😈" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={100} />
      </div>

      <div>
        <span id="duelo-oponente" className="text-sm font-medium mb-2 block">Escolha seu oponente</span>
        <div role="group" aria-labelledby="duelo-oponente" className="space-y-2 max-h-[300px] overflow-y-auto">
          {isLoading ? (
            <div className="text-center py-4 text-muted-foreground">Carregando…</div>
          ) : opponents?.length === 0 ? (
            <EmptyState
              compact className="min-h-0 py-3"
              title="Nenhum oponente disponível"
              description="Tente de novo quando outros colaboradores estiverem cadastrados."
            />
          ) : (
            opponents?.map(opp => (
              <motion.button key={opp.id} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={() => setSelectedOpponent(opp.id)}
                className={`w-full p-3 rounded-xl border flex items-center gap-3 text-left transition-all ${selectedOpponent === opp.id ? 'border-primary bg-primary/10' : 'border-border bg-card hover:border-primary/50'}`}>
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-accent to-secondary flex items-center justify-center text-sm font-bold">{opp.display_name?.charAt(0).toUpperCase() || "?"}</div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{opp.display_name || "Jogador"}</p>
                  <p className="text-xs text-muted-foreground">Nível {opp.level} • {formatNumber(opp.xp)} XP</p>
                </div>
                {selectedOpponent === opp.id && <Check className="w-5 h-5 text-primary" />}
              </motion.button>
            ))
          )}
        </div>
      </div>

      <Button onClick={handleCreate} disabled={!selectedOpponent || createDuel.isPending} className="w-full">
        <Swords className="w-4 h-4 mr-2" />{createDuel.isPending ? "Enviando…" : "Enviar Desafio"}
      </Button>
    </div>
  );
});
CreateDuelDialog.displayName = "CreateDuelDialog";
