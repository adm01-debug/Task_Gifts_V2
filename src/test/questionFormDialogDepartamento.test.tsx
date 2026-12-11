import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QuestionFormDialog, emptyForm } from "@/components/quiz/QuestionFormDialog";

/**
 * Regressao: QuestionFormDialog.tsx tinha <SelectItem value=""> no seletor de
 * departamento. @radix-ui/react-select ^2 lanca excecao ao montar o
 * SelectContent com um item de valor vazio - o formulario de perguntas (unica
 * feature de quiz com conteudo real) quebrava ao abrir o seletor. O valor
 * sentinela evita o crash (mesmo padrao de auction/AuctionAdminForm.tsx e
 * board/BoardTileRow.tsx) sem mudar o contrato externo: form.department_id
 * continua "" para "todos os departamentos".
 */
describe("QuestionFormDialog - seletor de departamento", () => {
  it("abre o dialogo e o seletor de departamento sem lancar excecao", () => {
    const departamentos = [{ id: "d1", name: "Vendas" }, { id: "d2", name: "TI" }];
    expect(() =>
      render(
        <QuestionFormDialog
          open
          onOpenChange={vi.fn()}
          editingId={null}
          form={emptyForm}
          setForm={vi.fn()}
          departments={departamentos}
          onSubmit={vi.fn()}
          isSaving={false}
        />,
      ),
    ).not.toThrow();

    const trigger = screen.getByText("Todos");
    expect(() => fireEvent.click(trigger)).not.toThrow();
  });

  it("mantem department_id vazio quando o usuario escolhe 'Todos'", () => {
    const setForm = vi.fn();
    render(
      <QuestionFormDialog
        open
        onOpenChange={vi.fn()}
        editingId={null}
        form={{ ...emptyForm, department_id: "d1" }}
        setForm={setForm}
        departments={[{ id: "d1", name: "Vendas" }]}
        onSubmit={vi.fn()}
        isSaving={false}
      />,
    );
    fireEvent.click(screen.getByText("Vendas"));
    fireEvent.click(screen.getByText("Todos", { selector: "*" }));
    const chamadas = setForm.mock.calls;
    const ultimaChamada = chamadas[chamadas.length - 1]?.[0];
    expect(ultimaChamada?.department_id).toBe("");
  });
});
