import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gift, Coins, Sparkles, Zap, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import confetti from "canvas-confetti";
import {
  LUCKY_DROP_ABERTURAS_POR_DIA,
  type LuckyDropRarity,
  type LuckyDropResult,
} from "@/services/luckyDropService";
import { useAberturasDoLuckyDropHoje, useAbrirLuckyDrop } from "@/hooks/useLuckyDrop";

const rarityColors: Record<LuckyDropRarity, string> = {
  common: "from-slate-400 to-slate-500",
  rare: "from-blue-400 to-blue-600",
  epic: "from-purple-400 to-purple-600",
  legendary: "from-warning/10 to-warning/10",
};

const rarityGlow: Record<LuckyDropRarity, string> = {
  common: "shadow-slate-400/30",
  rare: "shadow-blue-500/40",
  epic: "shadow-purple-500/50",
  legendary: "shadow-warning/60",
};

const legendaDaRaridade: Record<LuckyDropRarity, string> = {
  legendary: "LEGENDARY_ASSET_ACQUIRED // CRITICAL_SUCCESS",
  epic: "EPIC_UPGRADE_DETECTED // HIGH_VALUE",
  rare: "RARE_RESOURCE_EXTRACTED // SUCCESS",
  common: "STANDARD_ISSUE_REWARD // COMPLETED",
};

type Fase = "intro" | "opening" | "reveal" | "limite" | "erro";

interface LuckyDropProps {
  isOpen: boolean;
  onClose: () => void;
}

const espera = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * O premio vem de `open_lucky_drop` (servidor): XP/moedas ja entram no perfil
 * durante a abertura. A tela so revela o que o banco decidiu.
 */
export function LuckyDrop({ isOpen, onClose }: LuckyDropProps) {
  return (
    <AnimatePresence>
      {isOpen && <LuckyDropDialog onClose={onClose} />}
    </AnimatePresence>
  );
}

// Remonta a cada abertura, entao comeca sempre na fase inicial sem efeito.
function LuckyDropDialog({ onClose }: { onClose: () => void }) {
  const [fase, setFase] = useState<Fase>("intro");
  const [resultado, setResultado] = useState<LuckyDropResult | null>(null);
  const abrir = useAbrirLuckyDrop();
  const { data: aberturasHoje } = useAberturasDoLuckyDropHoje();
  const restantes = Math.max(0, LUCKY_DROP_ABERTURAS_POR_DIA - (aberturasHoje ?? 0));

  const handleOpen = async () => {
    if (restantes === 0 && aberturasHoje !== undefined) {
      setFase("limite");
      return;
    }

    setFase("opening");
    const [premio] = await Promise.all([
      abrir.mutateAsync().catch(() => null),
      espera(1500),
    ]);

    if (!premio) {
      setFase("erro");
      return;
    }

    if (premio.dailyLimitHit) {
      setFase("limite");
      return;
    }

    setResultado(premio);
    setFase("reveal");

    if (premio.rarity === "legendary" || premio.rarity === "epic") {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: premio.rarity === "legendary"
          ? ["#fbbf24", "#f59e0b", "#d97706"]
          : ["#a855f7", "#9333ea", "#7c3aed"],
      });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm mx-4"
      >
            {fase === "intro" && (
              <motion.div
                initial={{ y: 20 }}
                animate={{ y: 0 }}
                className="bg-card rounded-3xl p-10 text-center border border-primary/30 shadow-[0_0_50px_rgba(0,255,255,0.15)] relative overflow-hidden backdrop-blur-2xl"
              >
                <div className="absolute inset-0 pointer-events-none opacity-10">
                  <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_0%,cyan_50%,transparent_100%)] bg-[length:100%_4px] animate-scanline" />
                </div>

                <motion.div
                  animate={{ rotate: [0, -10, 10, -10, 0], scale: [1, 1.1, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="inline-flex p-6 rounded-3xl bg-gradient-to-br from-primary via-accent to-primary text-white mb-6 shadow-glow-primary relative z-10"
                >
                  <Gift className="w-16 h-16 animate-pulse" />
                </motion.div>

                <h2 className="text-3xl font-black mb-2 text-white uppercase italic tracking-widest">
                  Tactical Drop
                </h2>
                <p className="text-xs text-muted-foreground mb-8 font-black uppercase tracking-tighter opacity-70">
                  SECURE_CONTAINER_LOCATED // AUTHORIZATION_REQUIRED
                </p>

                <Button
                  onClick={handleOpen}
                  variant="hero"
                  className="w-full shadow-glow-primary uppercase font-black italic tracking-[0.2em] py-6"
                >
                  <Sparkles className="w-5 h-5 mr-3" />
                  INITIALIZE_EXTRACTION
                </Button>

                <p className="mt-4 text-caption font-black uppercase tracking-widest text-muted-foreground">
                  {restantes} de {LUCKY_DROP_ABERTURAS_POR_DIA} aberturas restantes hoje
                </p>
              </motion.div>
            )}

            {fase === "opening" && (
              <motion.div className="bg-card rounded-3xl p-10 text-center border border-primary/30 shadow-glow-primary backdrop-blur-2xl relative overflow-hidden">
                <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
                <motion.div
                  animate={{ rotate: [0, 360], scale: [1, 1.2, 1] }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="inline-flex p-6 rounded-3xl bg-gradient-to-br from-primary via-accent to-primary text-white mb-6 shadow-glow-primary"
                >
                  <Gift className="w-16 h-16" />
                </motion.div>
                <p className="text-sm font-black text-primary animate-pulse uppercase tracking-[0.3em] italic">DECRYPTING_CONTAINER...</p>
              </motion.div>
            )}

            {fase === "reveal" && resultado && resultado.rarity && (
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", damping: 15 }}
                className={`bg-card rounded-3xl p-10 text-center border-2 border-primary/40 shadow-glow-primary backdrop-blur-2xl relative overflow-hidden ${rarityGlow[resultado.rarity]}`}
              >
                <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />

                <motion.div
                  initial={{ y: -50, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2 }}
                  className={`inline-flex p-6 rounded-3xl bg-gradient-to-br ${rarityColors[resultado.rarity]} text-white mb-6 shadow-glow-sm relative z-10 border border-white/20`}
                >
                  {resultado.rewardType === "xp"
                    ? <Zap className="w-8 h-8" />
                    : <Coins className="w-8 h-8" />}
                </motion.div>

                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.4 }}
                  className="relative z-10"
                >
                  <span className={`text-caption font-black uppercase tracking-[0.2em] px-4 py-1.5 rounded-lg bg-gradient-to-r ${rarityColors[resultado.rarity]} text-white italic shadow-lg`}>
                    RARE_ITEM_DETECTION: {resultado.rarity}
                  </span>

                  <h2 className="text-4xl font-black mt-6 mb-2 text-white italic uppercase tracking-tighter">
                    {resultado.rewardType === "xp" && `+${resultado.amount} XP`}
                    {resultado.rewardType === "coins" && `+${resultado.amount} CREDITS`}
                  </h2>

                  <p className="text-caption text-muted-foreground mb-8 font-black uppercase tracking-widest opacity-80 italic">
                    {legendaDaRaridade[resultado.rarity]}
                  </p>
                </motion.div>

                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.6 }}
                  className="relative z-10"
                >
                  <Button
                    onClick={onClose}
                    variant="hero"
                    className={`w-full uppercase font-black text-xs italic tracking-widest shadow-glow-primary bg-gradient-to-r ${rarityColors[resultado.rarity]}`}
                  >
                    TRANSFER_TO_INVENTORY
                  </Button>

                  <p className="mt-4 text-caption text-muted-foreground font-black uppercase tracking-widest">
                    Saldo: {resultado.coins} CREDITS // {resultado.xp} XP
                  </p>
                </motion.div>
              </motion.div>
            )}

            {fase === "limite" && (
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-card rounded-3xl p-10 text-center border border-warning/40 backdrop-blur-2xl"
              >
                <ShieldAlert className="w-12 h-12 mx-auto mb-4 text-warning" />
                <h2 className="text-xl font-black text-white uppercase italic tracking-widest mb-2">
                  Drop esgotado
                </h2>
                <p className="text-caption text-muted-foreground font-black uppercase tracking-widest mb-6">
                  Voce ja abriu {LUCKY_DROP_ABERTURAS_POR_DIA} containers hoje // volte amanha
                </p>
                <Button onClick={onClose} variant="outline" className="w-full uppercase font-black italic tracking-widest">
                  Fechar
                </Button>
              </motion.div>
            )}

            {fase === "erro" && (
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-card rounded-3xl p-10 text-center border border-destructive/40 backdrop-blur-2xl"
              >
                <ShieldAlert className="w-12 h-12 mx-auto mb-4 text-destructive" />
                <h2 className="text-xl font-black text-white uppercase italic tracking-widest mb-2">
                  Falha na extracao
                </h2>
                <p className="text-caption text-muted-foreground font-black uppercase tracking-widest mb-6">
                  O servidor nao confirmou a abertura // nenhum premio foi creditado
                </p>
                <Button onClick={() => { setFase("intro"); abrir.reset(); }} variant="hero" className="w-full uppercase font-black italic tracking-widest">
                  Tentar novamente
                </Button>
              </motion.div>
            )}
      </motion.div>
    </motion.div>
  );
}

// Componente de trigger para o dashboard
export function LuckyDropTrigger() {
  const [aberto, setAberto] = useState(false);
  const { data: aberturasHoje } = useAberturasDoLuckyDropHoje();
  const restantes = Math.max(0, LUCKY_DROP_ABERTURAS_POR_DIA - (aberturasHoje ?? 0));
  const esgotado = aberturasHoje !== undefined && restantes === 0;

  return (
    <div data-tour="lucky-drop">
      <motion.div
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className="relative overflow-hidden rounded-2xl bg-black/40 border border-primary/20 p-5 cursor-pointer shadow-lg hover:border-primary/50 transition-all duration-500 group"
        onClick={() => setAberto(true)}
      >
        {/* Animated background grid */}
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-[length:20px_20px] opacity-10" />

        <div className="flex items-center gap-5 relative z-10">
          <motion.div
            animate={{ rotate: [0, -8, 8, -8, 0], scale: [1, 1.1, 1] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="p-4 rounded-2xl bg-gradient-to-br from-primary via-accent to-primary text-white shadow-glow-primary border border-white/20 group-hover:shadow-glow-accent transition-all duration-500"
          >
            <Gift className="w-7 h-7" />
          </motion.div>

          <div className="flex-1">
            <h3 className="font-black text-sm text-white uppercase italic tracking-[0.1em] flex items-center gap-2">
              Tactical Cargo
              <motion.span
                animate={esgotado ? undefined : { opacity: [1, 0.4, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
                className="text-caption bg-primary text-primary-foreground dark:text-background font-black px-2 py-0.5 rounded-md italic"
              >
                {esgotado
                  ? "EXHAUSTED"
                  : aberturasHoje === undefined
                    ? "UNCLAIMED"
                    : `${restantes} LEFT`}
              </motion.span>
            </h3>
            <p className="text-caption text-muted-foreground font-black uppercase tracking-tighter opacity-70 italic mt-0.5">
              SECURE_DROP_AVAILABLE // EXTRACT_NOW
            </p>
          </div>

          <motion.div
            animate={{ x: [0, 6, 0], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="hidden sm:block"
          >
            <Sparkles className="w-6 h-6 text-primary" />
          </motion.div>
        </div>

        {/* Shimmer effect */}
        <motion.div
          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent"
          animate={{ x: ["-100%", "100%"] }}
          transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
        />
      </motion.div>

      <LuckyDrop isOpen={aberto} onClose={() => setAberto(false)} />
    </div>
  );
}
