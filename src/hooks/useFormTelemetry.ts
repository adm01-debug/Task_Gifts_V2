import { useCallback, useEffect, useRef } from "react";
import { track, type DadosDoEvento } from "@/lib/trackEventos";

/**
 * Etapa 195 do plano de UX: mede abandono de formulario.
 *
 * Emite `form_start` no primeiro campo tocado, `form_submit_ok`,
 * `form_submit_error` (nome do campo que reprovou, nunca o valor) e
 * `form_abandon` quando o formulario desmonta ou a pagina descarrega com
 * alteracao pendente e sem envio.
 *
 * **Nunca envia o que foi digitado.** So o nome logico do campo.
 *
 * Formulários multi-etapa (Pulse) passam `etapa` para saber onde a pessoa
 * desistiu.
 */

export type OpcoesDoFormulario = {
  /** Tem alteracao pendente (o que o formulario considera "sujo"). */
  dirty: boolean;
  /** Etapa atual em formulario multi-etapa. */
  etapa?: number | string;
  /** Nome do campo que a pessoa tocou por ultimo. */
  ultimoCampo?: string | null;
  /** Desliga a medicao (ex.: formulario desabilitado ou modal fechado). */
  ativo?: boolean;
};

export type FormularioTelemetria = {
  /** Chame no primeiro `onFocus`/`onChange` de campo — idempotente. */
  iniciar: (campo?: string) => void;
  /** Chame no `onChange` de cada campo para registrar o ultimo tocado. */
  marcarCampo: (campo: string) => void;
  /** Sucesso confirmado (promise resolvida) — anula o abandono. */
  enviado: () => void;
  /** Falha de validacao/envio. Passe o nome do campo que reprovou. */
  falhou: (campo?: string) => void;
  /** Para `<form onSubmit>`: registra envio e segue. */
  onFormSubmit: () => void;
};

export function useFormTelemetry(
  formId: string,
  opcoes: OpcoesDoFormulario,
): FormularioTelemetria {
  const { dirty, etapa, ultimoCampo, ativo = true } = opcoes;
  const iniciado = useRef(false);
  const concluido = useRef(false);
  const ultimo = useRef<string | null>(ultimoCampo ?? null);
  // Refs com o estado mais recente para o cleanup e o pagehide lerem sem
  // reassinar os listeners a cada tecla.
  const estadoAtual = useRef({ dirty, etapa, ativo });
  useEffect(() => {
    estadoAtual.current = { dirty, etapa, ativo };
  }, [dirty, etapa, ativo]);

  useEffect(() => {
    ultimo.current = ultimoCampo ?? ultimo.current;
  }, [ultimoCampo]);

  const dadosBase = useCallback(
    (extra: DadosDoEvento = {}): DadosDoEvento => ({
      form: formId,
      ...(estadoAtual.current.etapa !== undefined ? { etapa: estadoAtual.current.etapa } : {}),
      ...(ultimo.current ? { ultimo_campo: ultimo.current } : {}),
      ...extra,
    }),
    [formId],
  );

  const iniciar = useCallback(
    (campo?: string) => {
      if (!estadoAtual.current.ativo || iniciado.current) return;
      iniciado.current = true;
      if (campo) ultimo.current = campo;
      track("form_start", dadosBase());
    },
    [dadosBase],
  );

  const marcarCampo = useCallback(
    (campo: string) => {
      ultimo.current = campo;
      iniciar(campo);
    },
    [iniciar],
  );

  const enviado = useCallback(() => {
    if (!iniciado.current || concluido.current) return;
    concluido.current = true;
    track("form_submit_ok", dadosBase());
  }, [dadosBase]);

  const falhou = useCallback(
    (campo?: string) => {
      // Erro de validacao nao fecha o formulario: continua medindo abandono.
      if (!iniciado.current) iniciar(campo);
      if (campo) ultimo.current = campo;
      track("form_submit_error", dadosBase(campo ? { campo } : {}));
    },
    [dadosBase, iniciar],
  );

  const abandonar = useCallback(() => {
    const { dirty: sujo, ativo: ligado } = estadoAtual.current;
    if (!ligado || !iniciado.current || concluido.current || !sujo) return;
    concluido.current = true;
    track("form_abandon", dadosBase());
  }, [dadosBase]);

  useEffect(() => {
    const aoSair = () => abandonar();
    const aoEsconder = () => {
      if (document.visibilityState === "hidden") abandonar();
    };
    window.addEventListener("pagehide", aoSair);
    document.addEventListener("visibilitychange", aoEsconder);
    return () => {
      window.removeEventListener("pagehide", aoSair);
      document.removeEventListener("visibilitychange", aoEsconder);
      abandonar();
    };
  }, [abandonar]);

  return { iniciar, marcarCampo, enviado, falhou, onFormSubmit: enviado };
}
