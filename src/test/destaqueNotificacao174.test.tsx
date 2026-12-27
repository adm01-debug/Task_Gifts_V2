import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  DURACAO_REALCE_MS,
  lerDestaque,
  useRealceDeNotificacao,
} from "@/hooks/useDestaqueDeNotificacao";
import { resolveNotificationUrl } from "@/lib/notificationUrl";

function Item({ tipo, id }: { tipo: string; id: string }) {
  const { realcado, atributos } = useRealceDeNotificacao(tipo, id);
  return (
    <div data-testid="item" data-realce={realcado ? "sim" : "nao"} {...atributos}>
      item
    </div>
  );
}

function montar(url: string, tipo: string, id: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Item tipo={tipo} id={id} />
    </MemoryRouter>,
  );
}

describe("etapa 174 - deep link de notificação com contexto", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("lê o parâmetro destacado", () => {
    expect(lerDestaque("achievement:abc-1")).toEqual({ tipo: "achievement", id: "abc-1" });
    expect(lerDestaque("kudos:1:2")).toEqual({ tipo: "kudos", id: "1:2" });
    expect(lerDestaque("sem-id")).toBeNull();
    expect(lerDestaque(null)).toBeNull();
  });

  it("destaca a conquista apontada pela notificação", () => {
    montar("/conquistas?highlight=achievement:abc-1", "achievement", "abc-1");
    const item = screen.getByTestId("item");
    expect(item).toHaveAttribute("data-destaque", "achievement:abc-1");
    expect(item).toHaveAttribute("data-realce", "sim");
  });

  it("não destaca itens que não são o alvo", () => {
    montar("/conquistas?highlight=achievement:abc-1", "achievement", "outro");
    const item = screen.getByTestId("item");
    expect(item).not.toHaveAttribute("data-destaque");
    expect(item).toHaveAttribute("data-realce", "nao");
  });

  it("remove o realce depois do tempo", () => {
    montar("/feed?highlight=kudos:42", "kudos", "42");
    expect(screen.getByTestId("item")).toHaveAttribute("data-realce", "sim");
    act(() => {
      vi.advanceTimersByTime(DURACAO_REALCE_MS + 10);
    });
    expect(screen.getByTestId("item")).toHaveAttribute("data-realce", "nao");
  });

  it.each([
    ["achievement", { achievement_id: "a1" }, "/conquistas?highlight=achievement:a1"],
    ["quest", { quest_id: "q1" }, "/minhas-missoes?highlight=quest:q1"],
    ["duel", { duel_id: "d1" }, "/duelos?highlight=duel:d1"],
    ["kudos", { kudos_id: "k1" }, "/feed?highlight=kudos:k1"],
  ])("monta o destino com contexto para %s", (tipo, data, esperado) => {
    expect(resolveNotificationUrl(tipo, data)).toBe(esperado);
  });
});
