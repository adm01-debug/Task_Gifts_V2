import { useCallback, useEffect, useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useLocation } from "react-router-dom";
import { padraoDaRota } from "@/lib/trackEventos";
import {
  LIMITE_DO_COMENTARIO,
  devePerguntar,
  marcarPromptMostrado,
  rotaBloqueada,
  salvarVotoDeTela,
  segmentoDoViewport,
} from "@/services/uxFeedbackService";

/**
 * Etapa 196 do plano de UX: "Esta tela ajudou?" (CES) no rodape das telas
 * nivel 2+. Discreto, dispensavel e nunca no meio de fluxo transacional.
 *
 * - No maximo 1 prompt a cada 14 dias por pessoa e 1 por rota a cada 30 dias.
 * - Nao aparece em /loja, /auth, /reset-password nem /forgot-password.
 * - "Nao ajudou" abre campo opcional com aviso de nao incluir dado pessoal.
 * - Nunca exibe o nome de quem comentou.
 */

type Estado = "fechado" | "perguntando" | "comentando" | "agradecendo";

function rotaAtual(): string {
  if (typeof window === "undefined") return "/";
  return padraoDaRota(window.location.pathname);
}

export function ScreenFeedback() {
  const location = useLocation();
  const rota = padraoDaRota(location.pathname);
  const [estado, setEstado] = useState<Estado>("fechado");
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Reavalia so quando muda de rota: o prompt aparece depois de a pessoa
  // usar a tela (2 s), nao no primeiro pixel.
  useEffect(() => {
    setEstado("fechado");
    setComentario("");
    if (rotaBloqueada(location.pathname) || !devePerguntar(rota)) return;
    const temporizador = window.setTimeout(() => {
      if (!rotaBloqueada(window.location.pathname) && devePerguntar(rota)) {
        setEstado("perguntando");
      }
    }, 2000);
    return () => window.clearTimeout(temporizador);
  }, [location.pathname, rota]);

  const registrar = useCallback(
    async (ajudou: boolean, texto?: string) => {
      setEnviando(true);
      marcarPromptMostrado(rota);
      await salvarVotoDeTela({
        ajudou,
        rota,
        viewport: segmentoDoViewport(window.innerWidth),
        release: import.meta.env.VITE_APP_VERSION ?? null,
        comentario: texto ?? null,
      });
      setEnviando(false);
      setEstado("agradecendo");
    },
    [rota],
  );

  const dispensar = useCallback(() => {
    // Dispensar conta como "nao perguntar de novo tao cedo".
    marcarPromptMostrado(rota);
    setEstado("fechado");
  }, [rota]);

  if (estado === "fechado") return null;

  if (estado === "agradecendo") {
    return (
      <p className="max-w-7xl mx-auto px-6 md:px-12 py-6 text-sm text-muted-foreground" role="status">
        Obrigado — isso ajuda a melhorar a próxima versão desta tela.
      </p>
    );
  }

  return (
    <section
      aria-label="Avaliação da tela"
      className="max-w-7xl mx-auto px-6 md:px-12 py-6"
    >
      <div className="rounded-xl border border-border/60 bg-card/60 p-4">
        {estado === "perguntando" ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-foreground">Esta tela ajudou?</span>
            <Button
              size="sm"
              variant="outline"
              disabled={enviando}
              onClick={() => void registrar(true)}
            >
              <ThumbsUp className="h-4 w-4 mr-1.5" aria-hidden="true" />
              Sim
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={enviando}
              onClick={() => setEstado("comentando")}
            >
              <ThumbsDown className="h-4 w-4 mr-1.5" aria-hidden="true" />
              Não
            </Button>
            <Button size="sm" variant="ghost" onClick={dispensar}>
              Agora não
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <label htmlFor="ux-feedback-comentario" className="text-sm font-medium text-foreground">
              O que atrapalhou? (opcional)
            </label>
            <Textarea
              id="ux-feedback-comentario"
              value={comentario}
              maxLength={LIMITE_DO_COMENTARIO}
              rows={2}
              onChange={(evento) => setComentario(evento.target.value)}
              placeholder="Não inclua dados pessoais."
            />
            <div className="flex items-center gap-2">
              <Button size="sm" disabled={enviando} onClick={() => void registrar(false, comentario)}>
                Enviar
              </Button>
              <Button size="sm" variant="ghost" onClick={dispensar}>
                Cancelar
              </Button>
              <span className="ml-auto text-xs text-muted-foreground">
                {comentario.length}/{LIMITE_DO_COMENTARIO}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
