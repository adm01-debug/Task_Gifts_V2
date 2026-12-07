import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { TrailModuleEditor } from "@/components/trails/TrailModuleEditor";

const criar = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useTrails", () => ({
  useCreateModule: () => ({ mutateAsync: criar, isPending: false }),
  useUpdateModule: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteModule: () => ({ mutate: vi.fn(), isPending: false }),
  useReorderModules: () => ({ mutate: vi.fn() }),
}));

vi.mock("@/components/lms/ModuleViewer", () => ({ default: () => null }));

const CHAVE = "module-draft:v1:t1:new";

const montar = () =>
  render(<TrailModuleEditor trailId="t1" modules={[]} open onOpenChange={() => {}} />);

const abrirNovoModulo = () => fireEvent.click(screen.getByRole("button", { name: /novo módulo/i }));

describe("Rascunho do editor de módulos de trilha (etapa 150)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    criar.mockReset();
  });

  it("guarda o modulo novo e restaura ao reabrir", async () => {
    const primeira = montar();
    abrirNovoModulo();
    fireEvent.change(screen.getByLabelText("Título do módulo"), { target: { value: "Atendimento 101" } });

    // Debounce de 800 ms do rascunho; o timeout padrão (1 s) fica apertado sob
    // a carga do CI (suíte inteira em paralelo) e gerava falha intermitente.
    await waitFor(
      () => {
        const bruto = window.localStorage.getItem(CHAVE);
        expect(bruto).not.toBeNull();
        expect(JSON.parse(bruto!).dados.title).toBe("Atendimento 101");
      },
      { timeout: 5000 },
    );

    primeira.unmount();
    montar();
    abrirNovoModulo();

    expect(screen.getByLabelText("Título do módulo")).toHaveValue("Atendimento 101");
  });

  it("erro de campo aparece ao sair do campo, nao ao abrir", async () => {
    montar();
    abrirNovoModulo();
    const titulo = screen.getByLabelText("Título do módulo");

    // Ainda nao houve blur no campo: nada de erro.
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.change(titulo, { target: { value: "abc" } });
    fireEvent.change(titulo, { target: { value: "" } });
    fireEvent.blur(titulo);

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/título/i));
    expect(titulo).toHaveAttribute("aria-invalid", "true");
  });

  it("salvar com sucesso apaga o rascunho e fecha o dialogo", async () => {
    criar.mockResolvedValue({ id: "m1" });
    montar();
    abrirNovoModulo();
    fireEvent.change(screen.getByLabelText("Título do módulo"), { target: { value: "Modulo salvo" } });
    // Tipo "texto" exige o corpo.
    fireEvent.change(screen.getByLabelText("Conteúdo"), { target: { value: "Conteudo" } });
    await waitFor(() => expect(window.localStorage.getItem(CHAVE)).not.toBeNull(), { timeout: 5000 });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /salvar módulo/i }));
    });

    expect(criar).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(window.localStorage.getItem(CHAVE)).toBeNull(), { timeout: 5000 });
    await waitFor(() => expect(screen.queryByLabelText("Título do módulo")).toBeNull());
  });
});
