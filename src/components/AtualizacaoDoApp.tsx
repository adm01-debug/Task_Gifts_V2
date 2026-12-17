import { useCallback, useEffect, useRef, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigationGuardContext } from "@/contexts/NavigationGuardContext";

/**
 * AtualizacaoDoApp - aviso de versao nova do PWA.
 *
 * O service worker esta em registerType "prompt": quando sobe um deploy o SW
 * novo fica em espera e esta faixa aparece. Recarregar e escolha do
 * colaborador — nunca automatico — porque quiz, resgate da loja e formularios
 * abertos se perderiam no meio (etapa 61).
 *
 * Rotas seguras: com a tela sem alteracao nao salva (guarda sem
 * interceptador) e parada ha 2 min, a atualizacao aplica sozinha. Com
 * formulario sujo o aviso fica e so o clique recarrega.
 */
const OCIOSO_PARA_ATUALIZAR_MS = 2 * 60 * 1000;
const ESPERA_ANTES_DE_AVISAR_MS = 3 * 1000;
const CHECAGEM_DO_SW_MS = 60 * 60 * 1000;
/**
 * Etapa 178: PWA instalado e aba abertos ao mesmo tempo. Cada um tem o seu
 * service worker; quando um descobre a versao nova o outro continua velho e
 * quebra na proxima navegacao para um chunk antigo. Quem descobre avisa e quem
 * ainda nao sabe passa a mostrar o mesmo aviso (aplicar continua sendo clique).
 */
const CANAL_VERSAO_NOVA = "task-gifts-versao-nova";
const AVISO_VERSAO_NOVA = "versao-nova";

export function AtualizacaoDoApp() {
  const guarda = useNavigationGuardContext();
  const [aplicando, setAplicando] = useState(false);
  const [podeMostrar, setPodeMostrar] = useState(false);
  const ultimaAtividadeRef = useRef(Date.now());
  // Ref: o intervalo de ociosidade nao pode reiniciar a cada render.
  const aplicarRef = useRef<(recarregar?: boolean) => void>(() => {});

  const {
    needRefresh: [precisaAtualizar, setPrecisaAtualizar],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registro) {
      // Sem esta checagem periodica o navegador so percebe o deploy no
      // proximo carregamento completo.
      if (!registro) return;
      window.setInterval(() => {
        void registro.update().catch(() => {});
      }, CHECAGEM_DO_SW_MS);
    },
    onRegisterError(erro) {
      console.warn("Falha ao registrar service worker", erro);
    },
  });

  const aplicar = useCallback(
    (recarregar = true) => {
      setAplicando(true);
      void updateServiceWorker(recarregar);
    },
    [updateServiceWorker],
  );
  aplicarRef.current = aplicar;

  const atualizar = useCallback(() => {
    // O colaborador pediu agora: nada de confirmacao de descarte por cima.
    guarda.registrarSaidaPendente(true);
    guarda.continuarNavegacao();
    aplicar(true);
  }, [aplicar, guarda]);

  // Etapa 178: propaga o "tem versao nova" para as outras janelas do app.
  // Sempre escuta (o setter e' funcional, nao duplica) e so publica quando ha
  // o que avisar: assim uma janela que fica atualizada continua avisando a outra.
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const canal = new BroadcastChannel(CANAL_VERSAO_NOVA);
    try {
      canal.onmessage = (evento: MessageEvent) => {
        if (evento.data === AVISO_VERSAO_NOVA) setPrecisaAtualizar(true);
      };
      if (precisaAtualizar) canal.postMessage(AVISO_VERSAO_NOVA);
    } catch {
      // Canal fechado ou sem suporte: cada janela segue sozinha.
    }
    return () => canal.close();
  }, [precisaAtualizar, setPrecisaAtualizar]);

  // Aviso so depois de 3 s de carregamento: nao cobre o primeiro quadro.
  useEffect(() => {
    if (!precisaAtualizar) {
      setPodeMostrar(false);
      return;
    }
    const timer = window.setTimeout(() => setPodeMostrar(true), ESPERA_ANTES_DE_AVISAR_MS);
    return () => window.clearTimeout(timer);
  }, [precisaAtualizar]);

  // Rotas seguras: sem uso recente e sem formulario sujo, aplica sozinho.
  useEffect(() => {
    if (!precisaAtualizar) return;
    const marcarAtividade = () => {
      ultimaAtividadeRef.current = Date.now();
    };
    const eventos = ["pointerdown", "keydown", "scroll", "visibilitychange"] as const;
    eventos.forEach((evento) => window.addEventListener(evento, marcarAtividade, { passive: true }));

    const checar = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      // tentarSaida() responde true quando a tela registrou alteracao nao
      // salva; nesse caso nunca recarrega sozinho.
      if (guarda.tentarSaida()) {
        guarda.cancelarNavegacao();
        return;
      }
      if (Date.now() - ultimaAtividadeRef.current < OCIOSO_PARA_ATUALIZAR_MS) return;
      window.clearInterval(checar);
      aplicarRef.current(true);
    }, 15 * 1000);

    return () => {
      eventos.forEach((evento) => window.removeEventListener(evento, marcarAtividade));
      window.clearInterval(checar);
    };
  }, [precisaAtualizar, guarda]);

  if (!precisaAtualizar || !podeMostrar) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-6 z-[9998] flex items-center gap-3 rounded-full border border-border bg-card px-4 py-2 shadow-lg"
    >
      <RefreshCw className="h-4 w-4 text-primary" aria-hidden="true" />
      <span className="text-sm">Nova versão pronta</span>
      <Button size="sm" onClick={atualizar} disabled={aplicando}>
        {aplicando ? "Atualizando…" : "Atualizar"}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        aria-label="Avisar depois"
        onClick={() => setPrecisaAtualizar(false)}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
