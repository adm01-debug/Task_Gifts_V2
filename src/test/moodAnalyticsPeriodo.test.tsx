import { beforeAll, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * O seletor de periodo do painel de humor dizia "Esta semana / Este mes /
 * Este trimestre" mas o valor nunca chegava a consulta nenhuma: o hook buscava
 * historico fixo de 30 dias e equipe de 7. O teste amarra o periodo ao tamanho
 * da janela pedida ao hook.
 */
const opcoesRecebidas: Array<{ diasHistorico?: number; diasEquipe?: number }> = [];

vi.mock("@/hooks/useMoodTracker", () => ({
  useMoodTracker: (opcoes: { diasHistorico?: number; diasEquipe?: number } = {}) => {
    opcoesRecebidas.push(opcoes);
    return {
      moodHistory: [],
      teamStats: [],
      isLoading: false,
      submitMood: vi.fn(),
      hasRecordedToday: false,
    };
  },
}));

import { MoodAnalytics } from "@/components/admin/MoodAnalytics";

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

describe("MoodAnalytics — periodo do seletor", () => {
  it("pede ao hook a janela do periodo escolhido", async () => {
    opcoesRecebidas.length = 0;
    const user = userEvent.setup();
    render(<MoodAnalytics />);

    expect(opcoesRecebidas[opcoesRecebidas.length - 1]).toEqual({ diasHistorico: 7, diasEquipe: 7 });

    await user.click(screen.getByRole("combobox", { name: /per[ií]odo da an[aá]lise de humor/i }));
    await user.click(screen.getByRole("option", { name: /Este trimestre/i }));

    expect(opcoesRecebidas[opcoesRecebidas.length - 1]).toEqual({ diasHistorico: 90, diasEquipe: 90 });
  });
});