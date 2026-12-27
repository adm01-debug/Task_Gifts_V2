import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { ActivityComments } from "@/components/ActivityComments";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useActivityComments", () => ({
  useActivityComments: () => ({ comments: [], isLoading: false }),
  useAddComment: () => ({ mutateAsync: async () => {}, isPending: false }),
  useDeleteComment: () => ({ mutateAsync: async () => {} }),
}));

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

describe("Abas e botões de ícone com nome (etapa 130)", () => {
  it("as 4 abas do painel executivo mostram o texto (sem esconder no celular)", () => {
    const s = ler("src/pages/ExecutiveDashboard.tsx");
    expect(s).not.toMatch(/TabsTrigger[^>]*hidden sm:inline/);
    for (const t of ["Financeiro", "Pessoas", "Operacional", "Aprendizado"]) {
      expect(s).toContain(`>${t}</TabsTrigger>`);
    }
  });

  it("as abas de categoria do avatar não escondem o rótulo", () => {
    const s = ler("src/components/AvatarCustomizer.tsx");
    expect(s).toContain('<span className="text-xs">{categoryConfig[cat].label}</span>');
    expect(s).not.toContain("hidden md:block");
  });

  it("botões que só têm ícone recebem aria-label", () => {
    const alvos: [string, string][] = [
      ["src/components/lms/ModuleViewer.tsx", 'aria-label="Iniciar aula"'],
      ["src/components/ChurnPredictionPanel.tsx", 'aria-label={isOpen ? "Ocultar detalhes" : "Ver detalhes"}'],
      ["src/components/social/FeedFilters.tsx", 'aria-label="Remover filtro de tipo"'],
      ["src/pages/WebhookSubscriptionNew.tsx", 'aria-label="Copiar segredo"'],
      ["src/pages/WebhookSubscriptionNew.tsx", 'aria-label="Gerar novo segredo"'],
      ["src/components/webhooks/EditWebhookDialog.tsx", 'aria-label="Incluir evento"'],
      ["src/components/OfflineIndicator.tsx", 'aria-label="Reconectar"'],
    ];
    for (const [arquivo, marca] of alvos) {
      expect(ler(arquivo), arquivo).toContain(marca);
    }
  });

  it("o botão de Atualizar do feed mostra o texto no celular", () => {
    const s = ler("src/components/social/FeedFilters.tsx");
    expect(s).toContain("<span>Atualizar</span>");
    expect(s).not.toContain('hidden sm:inline">Atualizar');
  });

  it("o botão de comentários tem nome e informa se está aberto", () => {
    render(<ActivityComments activityId="a1" commentCount={0} onToggle={() => {}} isOpen={false} />);
    const botao = screen.getByRole("button", { name: "Comentários" });
    expect(botao).toHaveAttribute("aria-expanded", "false");
  });
});
