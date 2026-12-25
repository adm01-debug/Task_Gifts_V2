import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const espiao = vi.hoisted(() => ({
  listarMensagens: vi.fn(),
  listarGrupos: vi.fn(),
  listarColaboradores: vi.fn(),
  salvarGrupo: vi.fn(),
  excluirGrupo: vi.fn(),
  enviarParaColaborador: vi.fn(),
  enviarParaGrupo: vi.fn(),
  diagnosticar: vi.fn(),
  listarColaboradoresDoDepartamento: vi.fn(),
}));

vi.mock("@/services/zappMensagensService", () => ({
  zappMensagensService: espiao,
}));

vi.mock("@/hooks/useDepartments", () => ({
  useDepartments: () => ({ data: [{ id: "dep-1", name: "Comercial" }] }),
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), warning: vi.fn() }),
}));

import { MensagensColaboradores } from "@/components/admin/MensagensColaboradores";

const COLABORADOR_COM_TELEFONE = {
  id: "u1",
  display_name: "Ana",
  email: "ana@promo.com",
  phone: "5511999998888",
};
const COLABORADOR_SEM_TELEFONE = {
  id: "u2",
  display_name: "Bruno",
  email: "bruno@promo.com",
  phone: null,
};
const GRUPO = {
  id: "g1",
  nome: "Comercial",
  group_key: "comercial",
  jid: "5511999999999-1600000000@g.us",
  departamento_id: null,
  ativo: true,
  observacao: null,
};

const provedor = (filhos: ReactNode) => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={cliente}>{filhos}</QueryClientProvider>;
};

// Radix Select usa pointer capture e scrollIntoView, ausentes no jsdom.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

async function escolherNoSelect(disparador: HTMLElement, opcao: RegExp) {
  const usuario = userEvent.setup();
  await usuario.click(disparador);
  await usuario.click(await screen.findByRole("option", { name: opcao }));
}

function prepararAmbiente() {
  espiao.listarMensagens.mockResolvedValue([]);
  espiao.listarGrupos.mockResolvedValue([GRUPO]);
  espiao.listarColaboradores.mockResolvedValue([
    COLABORADOR_SEM_TELEFONE,
    COLABORADOR_COM_TELEFONE,
  ]);
  espiao.salvarGrupo.mockResolvedValue({ ok: true, id: "g2", erro: null });
  espiao.excluirGrupo.mockResolvedValue(undefined);
  espiao.enviarParaColaborador.mockResolvedValue({
    status: "enviado",
    mensagemId: "m1",
    destino: "5511999998888",
    erro: null,
  });
  espiao.enviarParaGrupo.mockResolvedValue({
    status: "enviado",
    mensagemId: "m2",
    destino: "5511999999999-1600000000@g.us",
    erro: null,
  });
  espiao.diagnosticar.mockResolvedValue({ ok: true, conexao: "open" });
}

describe("MensagensColaboradores — envio pelo Zapp Web V2", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    espiao.listarColaboradoresDoDepartamento.mockResolvedValue(null);
    prepararAmbiente();
  });

  it("envia ao colaborador escolhido e limpa o texto", async () => {
    render(provedor(<MensagensColaboradores />));

    await escolherNoSelect(await screen.findByRole("combobox", { name: "Colaborador" }), /Ana/);

    const campo = screen.getByLabelText("Mensagem") as HTMLTextAreaElement;
    fireEvent.change(campo, { target: { value: "Aviso do RH" } });
    fireEvent.click(screen.getByRole("button", { name: /Enviar pelo Zapp/ }));

    await waitFor(() =>
      expect(espiao.enviarParaColaborador).toHaveBeenCalledWith("u1", "Aviso do RH"),
    );
    await waitFor(() => expect(campo.value).toBe(""));
  });

  it("avisa que o colaborador sem telefone nao recebe", async () => {
    render(provedor(<MensagensColaboradores />));

    await escolherNoSelect(await screen.findByRole("combobox", { name: "Colaborador" }), /Bruno/);

    expect(
      await screen.findByText(/não tem telefone e o departamento dele não tem grupo de trabalho ativo/),
    ).toBeTruthy();
  });

  it("diz para qual grupo vai o aviso do colaborador sem telefone", async () => {
    espiao.listarColaboradoresDoDepartamento.mockResolvedValue([
      {
        usuario_id: "u2",
        nome: "Bruno",
        email: "bruno@promo.com",
        telefone: null,
        departamento: "Comercial",
        grupo: "Comercial Brasil",
      },
    ]);
    render(provedor(<MensagensColaboradores />));

    await escolherNoSelect(await screen.findByRole("combobox", { name: "Colaborador" }), /Bruno/);

    expect(await screen.findByText(/vai para o grupo "Comercial Brasil"/)).toBeTruthy();
  });

  it("envia ao grupo de trabalho escolhido", async () => {
    render(provedor(<MensagensColaboradores />));

    const usuario = userEvent.setup();
    await usuario.click(screen.getByRole("tab", { name: /Grupo de trabalho/ }));
    await escolherNoSelect(await screen.findByRole("combobox", { name: "Grupo de trabalho" }), /Comercial/);

    fireEvent.change(screen.getByLabelText("Mensagem"), { target: { value: "Reuniao as 9h" } });
    fireEvent.click(screen.getByRole("button", { name: /Enviar pelo Zapp/ }));

    await waitFor(() => expect(espiao.enviarParaGrupo).toHaveBeenCalledWith("g1", "Reuniao as 9h"));
  });

  it("cadastra grupo novo sem id", async () => {
    render(provedor(<MensagensColaboradores />));

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Logistica" } });
    fireEvent.change(screen.getByLabelText("Chave no Zapp"), { target: { value: "Logistica" } });
    fireEvent.change(screen.getByLabelText("JID"), {
      target: { value: "5511888887777-1700000000@g.us" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Cadastrar/ }));

    await waitFor(() =>
      expect(espiao.salvarGrupo).toHaveBeenCalledWith(
        expect.objectContaining({
          id: undefined,
          nome: "Logistica",
          // A chave e o endereco do grupo no Zapp: vai sempre em minusculas.
          group_key: "logistica",
          jid: "5511888887777-1700000000@g.us",
        }),
      ),
    );
  });

  it("nao cadastra grupo sem a chave do Zapp", async () => {
    render(provedor(<MensagensColaboradores />));

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Logistica" } });
    fireEvent.change(screen.getByLabelText("JID"), {
      target: { value: "5511888887777-1700000000@g.us" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Cadastrar/ }));

    await waitFor(() => expect(espiao.salvarGrupo).not.toHaveBeenCalled());
  });

  it("mostra o motivo quando o Zapp recusa o grupo", async () => {
    espiao.salvarGrupo.mockResolvedValue({
      ok: false,
      id: null,
      erro: "Credencial da integracao do Zapp recusada.",
    });
    render(provedor(<MensagensColaboradores />));

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Logistica" } });
    fireEvent.change(screen.getByLabelText("Chave no Zapp"), { target: { value: "logistica" } });
    fireEvent.change(screen.getByLabelText("JID"), {
      target: { value: "5511888887777-1700000000@g.us" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Cadastrar/ }));

    const { toast } = await import("sonner");
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Credencial da integracao do Zapp recusada."),
    );
  });

  it("edita o grupo existente reenviando com id", async () => {
    render(provedor(<MensagensColaboradores />));

    fireEvent.click(await screen.findByRole("button", { name: "Editar grupo Comercial" }));
    expect(await screen.findByDisplayValue("Comercial")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Salvar alteracoes/ }));

    await waitFor(() =>
      expect(espiao.salvarGrupo).toHaveBeenCalledWith(
        expect.objectContaining({ id: "g1", nome: "Comercial", group_key: "comercial" }),
      ),
    );
  });

  it("exclui grupo a partir da lista", async () => {
    render(provedor(<MensagensColaboradores />));

    fireEvent.click(await screen.findByRole("button", { name: "Excluir grupo Comercial" }));

    // Etapa 118: a exclusão passou a pedir confirmação antes de apagar.
    expect(espiao.excluirGrupo).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Excluir grupo" }));

    await waitFor(() => expect(espiao.excluirGrupo).toHaveBeenCalledWith("g1"));
  });
  it("avisa quando o departamento tem grupo mas ninguém vinculado", async () => {
    espiao.listarColaboradoresDoDepartamento.mockResolvedValue([
      {
        usuario_id: "u1",
        nome: "Ana",
        email: "ana@promo.com",
        telefone: null,
        departamento: "Comercial",
        departamento_id: "dep-1",
        grupo: "Comercial",
        sem_conta: false,
      },
    ]);
    espiao.listarGrupos.mockResolvedValue([
      GRUPO,
      { ...GRUPO, id: "g-rh", nome: "RH - Avisos", departamento_id: "dep-rh" },
    ]);

    render(provedor(<MensagensColaboradores />));

    const titulo = await screen.findByText("Grupo sem ninguém: o aviso não chega");
    const bloco = titulo.closest("div");
    expect(bloco?.textContent).toContain("RH - Avisos");
    expect(bloco?.textContent).not.toContain("Comercial —");
  });
});
