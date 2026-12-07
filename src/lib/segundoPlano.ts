import type { QueryClient } from "@tanstack/react-query";

/**
 * Etapa 171 — atualiza os dados ao voltar do segundo plano.
 *
 * No celular/PWA a aba fica `hidden` quando o usuario troca de app ou bloqueia
 * a tela. Com `refetchOnWindowFocus` desligado (Providers.tsx), o app voltava
 * com o dado de quando saiu: saldo, ranking e resgate pendente velhos. O canal
 * realtime tambem sofre com a queda e reabre sem avisar as queries — o
 * `tratarStatusRealtime` (etapa 37) cobre a queda do canal, nao o retorno.
 *
 * So revalida depois de um tempo minimo escondido (`LIMITE_ESCONDIDO_MS`):
 * trocar de aba por dois segundos nao pode virar uma rajada de requisicoes.
 */
export const LIMITE_ESCONDIDO_MS = 30_000;

export function atualizarAoVoltarDoSegundoPlano(
  queryClient: QueryClient,
  limiteMs: number = LIMITE_ESCONDIDO_MS,
): (() => void) | undefined {
  if (typeof document === "undefined") return undefined;

  let escondidoEm: number | null =
    document.visibilityState === "hidden" ? Date.now() : null;

  const aoMudarVisibilidade = () => {
    if (document.visibilityState === "hidden") {
      escondidoEm = Date.now();
      return;
    }

    const saiuEm = escondidoEm;
    escondidoEm = null;
    if (saiuEm === null || Date.now() - saiuEm < limiteMs) return;

    // `refetchType: "active"` = so as queries em uso agora; o resto segue o
    // staleTime normal quando a tela abrir.
    void queryClient.invalidateQueries({ refetchType: "active" });
  };

  document.addEventListener("visibilitychange", aoMudarVisibilidade);
  return () => document.removeEventListener("visibilitychange", aoMudarVisibilidade);
}