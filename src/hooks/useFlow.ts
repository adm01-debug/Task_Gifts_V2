import { useCallback, useMemo, useRef } from "react";
import { registrarFaseDoFluxo, type Fluxo } from "@/services/flowService";

/**
 * Funil de um fluxo (etapa 199): `start`, `step`, `done`, `fail`.
 *
 * `done` e `fail` so valem se houve `start` nesta montagem — evita evento
 * orfao que inflaria a taxa de conclusao. Repetir `start` (reabrir o dialogo
 * depois de fechar sem comprar) conta de novo: e outro percurso.
 */
export function useFlow(fluxo: Fluxo) {
  const iniciado = useRef(false);

  const start = useCallback(() => {
    iniciado.current = true;
    void registrarFaseDoFluxo({ flow: fluxo, phase: "flow_start" });
  }, [fluxo]);

  const step = useCallback(
    (nome: string) => {
      if (!iniciado.current) return;
      void registrarFaseDoFluxo({ flow: fluxo, phase: "flow_step", step: nome });
    },
    [fluxo],
  );

  const done = useCallback(() => {
    if (!iniciado.current) return;
    iniciado.current = false;
    void registrarFaseDoFluxo({ flow: fluxo, phase: "flow_done" });
  }, [fluxo]);

  const fail = useCallback(
    (codigo?: string) => {
      if (!iniciado.current) return;
      iniciado.current = false;
      void registrarFaseDoFluxo({ flow: fluxo, phase: "flow_error", step: codigo });
    },
    [fluxo],
  );

  return useMemo(() => ({ start, step, done, fail }), [start, step, done, fail]);
}
