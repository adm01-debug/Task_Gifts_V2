import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * PLANO-190 etapas 100, 102, 106 e 111: controles sem nome acessivel e botoes
 * de fechar anunciados em ingles.
 */

vi.mock("@/hooks/useCheckins", () => {
  const checkin = {
    id: "c1", employee_id: "e1", manager_id: "g1", status: "scheduled", xp_reward: 50,
    scheduled_at: "2026-12-20T10:00:00Z", notes: null, mood_rating: null, action_items: [],
    employee: { display_name: "Ana", avatar_url: null },
  };
  const estado = {
    templates: [], checkins: [checkin], upcomingCheckins: [checkin], isLoading: false, isError: false,
    refetch: vi.fn(), createCheckin: vi.fn(), completeCheckin: vi.fn(), addActionItem: vi.fn(),
    toggleActionItem: vi.fn(), isCreating: false,
  };
  return { useCheckins: () => estado };
});
vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: [] }) }));
vi.mock("@/hooks/useOneOnOnePreparation", () => ({
  useOneOnOnePreparationManual: () => ({ preparation: null, isLoading: false, prepare: vi.fn(), clear: vi.fn() }),
}));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => ({ isOffline: false }) }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/checkins/CheckinHistoryPanel", () => ({ CheckinHistoryPanel: () => null }));
vi.mock("@/hooks/useNineBox", () => ({
  useUpdateNineBoxEvaluation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/useDuels", () => ({
  usePotentialOpponents: () => ({ data: [], isLoading: false }),
  useCreateDuel: () => ({ mutate: vi.fn(), isPending: false }),
}));

import Checkins from "@/pages/Checkins";
import { Toaster, toast } from "@/components/ui/sonner";
import { EditEvaluationDialog } from "@/components/admin/ninebox/EditEvaluationDialog";
import { CreateDuelDialog } from "@/components/duels/CreateDuelDialog";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const RAIZ = process.cwd();
const ler = (rel: string) => readFileSync(path.join(RAIZ, rel), "utf8");
const comConsultas = (tela: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{tela}</QueryClientProvider>);

const avisos = vi.spyOn(console, "warn");
beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => avisos.mockClear());
afterAll(() => avisos.mockRestore());

const semDescricaoAusente = () =>
  expect(avisos.mock.calls.flat().join(" ")).not.toContain("Missing `Description`");

describe("check-ins (etapas 100 e 102)", () => {
  it("o grupo de humor tem nome e os dialogos nao avisam descricao ausente", async () => {
    comConsultas(<Checkins />);

    fireEvent.click(screen.getByRole("button", { name: /novo check-in/i }));
    expect(await screen.findByRole("dialog", { name: /agendar check-in/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));

    fireEvent.click(await screen.findByRole("button", { name: "Abrir check-in de Ana" }));
    expect(await screen.findByRole("radiogroup", { name: /se sentindo/i })).toBeInTheDocument();
    semDescricaoAusente();
  });
});

describe("avisos (etapa 102)", () => {
  it("o X do aviso e a regiao sao anunciados em portugues", async () => {
    render(<Toaster />);
    toast("Salvo");
    expect(await screen.findByRole("button", { name: "Fechar notificação" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Notificações/ })).toBeInTheDocument();
  });
});

describe("todo dialogo declara descricao ou a dispensa (etapa 102)", () => {
  const arquivos = (dir: string): string[] =>
    readdirSync(path.join(RAIZ, dir), { withFileTypes: true }).flatMap((e) => {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) return rel === "src/components/ui" ? [] : arquivos(rel);
      return rel.endsWith(".tsx") ? [rel] : [];
    });

  /** O corpo do dialogo pode morar num componente importado. */
  const filhoDescreve = (rel: string, fonte: string, bloco: string) =>
    [...bloco.matchAll(/<([A-Z]\w+)/g)].some(([, nome]) => {
      const origem = fonte.match(
        new RegExp(`import\\s+(?:\\{[^}]*\\b${nome}\\b[^}]*\\}|${nome})\\s+from\\s+["']((?:@/components|\\.)[^"']*)["']`),
      )?.[1];
      if (!origem) return false;
      const base = origem.startsWith("@/") ? `src/${origem.slice(2)}` : `${path.dirname(rel)}/${origem}`;
      const alvo = path.normalize(`${base}.tsx`);
      // As pecas de ui/ definem a descricao, nao a colocam no dialogo de ninguem.
      if (alvo.startsWith(path.normalize("src/components/ui/"))) return false;
      return existsSync(path.join(RAIZ, alvo)) && ler(alvo).includes("<DialogDescription");
    });

  // So a descricao do proprio dialogo vale: um CardDescription no corpo nao
  // e ligado pelo Radix.
  const DESCREVE = /(Dialog|Sheet|Drawer)Description\b|aria-describedby/;

  it("nenhum DialogContent sem DialogDescription nem aria-describedby", () => {
    const semDescricao = [...arquivos("src/pages"), ...arquivos("src/components")].flatMap((rel) => {
      const fonte = ler(rel);
      return [...fonte.matchAll(/<(DialogContent|SheetContent|DrawerContent|ResponsiveDialogContent)\b/g)]
        .filter((m) => {
          const bloco = fonte.slice(m.index, fonte.indexOf(`</${m[1]}>`, m.index));
          return !DESCREVE.test(bloco) && !filhoDescreve(rel, fonte, bloco);
        })
        .map((m) => `${rel}:${fonte.slice(0, m.index).split("\n").length}`);
    });
    expect(semDescricao).toEqual([]);
  });
});

describe("botoes so de icone (etapa 106)", () => {
  const script = path.join(RAIZ, "scripts/ci/check-botoes-icone.mjs");
  const rodar = (cwd: string) => execFileSync(process.execPath, [script], { cwd, stdio: "pipe" }).toString();

  it("o repositorio nao tem botao sem nome acessivel", () => {
    expect(() => rodar(RAIZ)).not.toThrow();
  });

  it("a guarda reprova um botao novo sem rotulo", () => {
    const pasta = mkdtempSync(path.join(tmpdir(), "botao-sem-nome-"));
    try {
      mkdirSync(path.join(pasta, "src"));
      writeFileSync(path.join(pasta, "src/x.tsx"), 'export const X = () => <Button size="icon"><Lixeira /></Button>;\n');
      expect(() => rodar(pasta)).toThrow();
    } finally {
      rmSync(pasta, { recursive: true, force: true });
    }
  });
});

describe("rotulos ligados aos controles (etapa 111)", () => {
  it("os controles deslizantes da revisao 9-box tem nome", () => {
    render(
      <Dialog open>
        <DialogContent>
          <EditEvaluationDialog
            evaluation={{ id: "a1", performance_score: 50, potential_score: 60, performance_notes: null, potential_notes: null }}
            personName="Ana"
            onClose={() => {}}
          />
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByRole("slider", { name: "Desempenho: 50%" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Potencial: 60%" })).toBeInTheDocument();
  });

  it("o formulario de duelo nomeia mensagem, duracao e oponente", () => {
    render(<CreateDuelDialog userId="u1" onClose={() => {}} />);
    expect(screen.getByLabelText("Mensagem (opcional)")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Duração do duelo" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Escolha seu oponente" })).toBeInTheDocument();
  });

  it.each([
    "src/pages/MissoesDepartamentoAdmin.tsx",
    "src/pages/CompetenciasAdmin.tsx",
    "src/components/admin/BadgesETitulosAdmin.tsx",
    "src/components/admin/ninebox/EditEvaluationDialog.tsx",
    "src/components/admin/PasswordResetApprovalPanel.tsx",
    "src/components/security/PasskeysPanel.tsx",
  ])("%s nao tem rotulo solto e todo htmlFor aponta para um id", (rel) => {
    const fonte = ler(rel);
    const soltos = [...fonte.matchAll(/<[Ll]abel\b[^>]*>/g)].map((m) => m[0]).filter((t) => !/htmlFor|id=/.test(t));
    expect(soltos).toEqual([]);
    for (const [, alvo] of fonte.matchAll(/htmlFor="([^"]+)"/g)) expect(fonte).toContain(`id="${alvo}"`);
  });
});
