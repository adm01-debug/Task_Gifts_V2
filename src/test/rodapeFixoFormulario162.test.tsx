import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RewardFormDialog } from "@/components/shop-admin/RewardFormDialog";

/**
 * Etapa 162: formulario em dialogo no celular.
 *
 * O corpo do dialogo ja rolava (etapa 76), mas o rodape ficava no fim do
 * conteudo: em tela baixa, ou com o teclado aberto, Salvar saia da tela.
 */

const RAIZ = path.resolve(__dirname, "..", "..");
const ler = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), "utf-8");

const FormularioLongo = () => (
  <Dialog open>
    <DialogContent data-testid="caixa">
      <DialogHeader>
        <DialogTitle>Nova recompensa</DialogTitle>
      </DialogHeader>
      {Array.from({ length: 30 }, (_, i) => (
        <input key={i} aria-label={`campo ${i}`} />
      ))}
      <DialogFooter data-testid="rodape">
        <button>Cancelar</button>
        <button>Salvar</button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

describe("rodape fixo em formulario de dialogo (etapa 162)", () => {
  it("o rodape fica preso na base do corpo rolavel", () => {
    render(<FormularioLongo />);
    const rodape = screen.getByTestId("rodape");

    expect(rodape.className).toContain("sticky");
    expect(rodape.className).toContain("bottom-0");
    expect(rodape.className).toContain("bg-background");
    expect(rodape.className).toContain("border-t");
    expect(rodape.className).toContain("env(safe-area-inset-bottom)");
  });

  it("o rodape nao cria rolagem lateral", () => {
    render(<FormularioLongo />);
    expect(screen.getByTestId("rodape").className).not.toContain("-mx");
  });

  it("o rodape continua dentro do corpo que rola", () => {
    render(<FormularioLongo />);
    const caixa = screen.getByTestId("caixa");
    const corpo = caixa.querySelector(".overflow-y-auto");
    expect(corpo).not.toBeNull();
    expect(corpo?.contains(screen.getByTestId("rodape"))).toBe(true);
  });

  it("o dialogo real de recompensa usa o rodape fixo", () => {
    render(
      <RewardFormDialog open onOpenChange={vi.fn()} editingReward={null} onSave={vi.fn()} isSaving={false} />,
    );
    const salvar = screen.getByRole("button", { name: "Salvar" });
    const rodape = salvar.parentElement;
    expect(rodape?.className).toContain("sticky");
    expect(rodape?.className).toContain("bottom-0");
  });

  it("campo focado e trazido para a area visivel", () => {
    expect(ler("src/components/ui/dialog.tsx")).toContain('alvo.scrollIntoView?.({ block: "nearest" })');
  });
});
