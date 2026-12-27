import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ModuleViewer from "@/components/lms/ModuleViewer";
import type { TrailModule } from "@/services/trailsService";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

/**
 * Etapa 187: `prose-invert` fixo pintava texto claro sobre o fundo claro do
 * tema claro, deixando a aula ilegível.
 */
const modulo = (content: Record<string, unknown>): TrailModule =>
  ({
    id: "m1",
    trail_id: "t1",
    title: "Aula",
    content_type: "text",
    content,
    xp_reward: 10,
    duration_minutes: 5,
    order_index: 0,
  }) as unknown as TrailModule;

describe("texto da aula nos dois temas (etapa 187)", () => {
  it.each([
    ["HTML", { html: "<p>conteúdo da aula</p>" }],
    ["texto puro", { text: "conteúdo da aula" }],
  ])("só inverte as cores no tema escuro (%s)", (_tipo, content) => {
    render(<ModuleViewer module={modulo(content)} onComplete={vi.fn()} onClose={vi.fn()} />);

    const bloco = screen.getByText("conteúdo da aula").closest(".prose")!;
    expect(bloco.classList.contains("dark:prose-invert")).toBe(true);
    expect(bloco.classList.contains("prose-invert")).toBe(false);
  });
});
