import { describe, it, expect, vi, beforeEach } from "vitest";

const rpc = vi.fn();
const invoke = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...args),
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
  },
}));

import { externalTaskService, type ExternalTask } from "./externalTaskService";

const tarefa: ExternalTask = {
  id: "6f2a0dd0-0000-4000-8000-000000000001",
  external_system: "promo-tarefas",
  tarefa_dono_id: "9c1b7c40-0000-4000-8000-000000000001",
  title: "Conferir nota fiscal",
  status: "pending",
  deadline_at: null,
  completed_at: null,
  xp_reward: 50,
  coin_reward: 25,
  atraso_horas_uteis: null,
  is_late: false,
};

describe("externalTaskService", () => {
  beforeEach(() => {
    rpc.mockReset();
    invoke.mockReset();
  });

  it("lê a lista pela RPC do proprio usuario", async () => {
    rpc.mockResolvedValue({ data: [tarefa], error: null });

    const lista = await externalTaskService.getMinhasTarefasExternas();

    expect(rpc).toHaveBeenCalledWith("minhas_tarefas_externas");
    expect(lista).toEqual([tarefa]);
  });

  it("entrega pelo evento do dono da tarefa, nao pelo complete_external_task", async () => {
    invoke.mockResolvedValue({ data: { aplicado: true, motivo: "aplicado", xp_earned: 55 }, error: null });

    const efeito = await externalTaskService.concluirTarefaExterna(tarefa);

    expect(rpc).not.toHaveBeenCalled();
    const [fn, opcoes] = invoke.mock.calls[0] as [string, { body: Record<string, unknown> }];
    expect(fn).toBe("tarefa-eventos");
    expect(opcoes.body.tipo).toBe("tarefa.concluida");
    expect(opcoes.body.ids).toEqual({ tarefa_dono_id: tarefa.tarefa_dono_id });
    expect(efeito.xp_earned).toBe(55);
  });

  it("recusa entregar tarefa sem dono no kit", async () => {
    await expect(
      externalTaskService.concluirTarefaExterna({ ...tarefa, tarefa_dono_id: null }),
    ).rejects.toThrow(/kit de tarefas/);
    expect(invoke).not.toHaveBeenCalled();
  });

  it("transforma recusa do servidor em erro com o motivo", async () => {
    invoke.mockResolvedValue({
      data: { aplicado: false, motivo: "sem_responsavel", sem_responsavel: true, aviso: "sem responsavel" },
      error: null,
    });

    await expect(externalTaskService.concluirTarefaExterna(tarefa)).rejects.toThrow("sem responsavel");
  });
});