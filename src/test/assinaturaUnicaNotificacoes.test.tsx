import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { StrictMode, type ReactNode } from "react";

/**
 * Sino no celular: MobileHeader, MobileBottomNav e a pagina /notificacoes chamam
 * `useNotifications`, que assina um canal de nome fixo. O segundo `.on()` lancava
 * "cannot add postgres_changes callbacks ... after subscribe()" e a tela caia em
 * "Algo deu errado".
 *
 * O client Supabase e o realtime-js sao os reais; so a rede (WebSocket e fetch)
 * e simulada.
 */
const rede = vi.hoisted(() => {
  type Quadro = [string | null, string | null, string, string, Record<string, unknown>];
  const entradas = new Map<string, { socket: SocketFalso; joinRef: string | null }>();

  class SocketFalso {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    readyState = 0;
    binaryType = "arraybuffer";
    bufferedAmount = 0;
    onopen: (() => void) | null = null;
    onclose: ((e: unknown) => void) | null = null;
    onerror: ((e: unknown) => void) | null = null;
    onmessage: ((e: { data: string }) => void) | null = null;

    constructor() {
      setTimeout(() => {
        this.readyState = 1;
        this.onopen?.();
      }, 0);
    }

    responder(quadro: Quadro) {
      setTimeout(() => this.onmessage?.({ data: JSON.stringify(quadro) }), 0);
    }

    send(dados: string) {
      if (typeof dados !== "string") return;
      const [joinRef, ref, topico, evento, corpo] = JSON.parse(dados) as Quadro;
      const ok = (response: unknown) =>
        this.responder([joinRef, ref, topico, "phx_reply", { status: "ok", response }]);
      if (evento === "phx_join") {
        const filtros = (corpo.config as { postgres_changes: object[] }).postgres_changes;
        entradas.set(topico, { socket: this, joinRef });
        ok({ postgres_changes: filtros.map((f, i) => ({ ...f, id: i + 1 })) });
        return;
      }
      if (evento === "phx_leave") entradas.delete(topico);
      ok({});
    }

    close() {
      this.readyState = 3;
    }
  }

  return {
    SocketFalso,
    entradas,
    /** Envia um INSERT a todo canal que o "servidor" considera inscrito. */
    inserir(registro: Record<string, unknown>) {
      for (const [topico, { socket, joinRef }] of entradas) {
        socket.responder([
          joinRef,
          null,
          topico,
          "postgres_changes",
          {
            ids: [1],
            data: {
              type: "INSERT",
              schema: "public",
              table: "notifications",
              commit_timestamp: new Date().toISOString(),
              columns: [],
              record: registro,
              errors: null,
            },
          },
        ]);
      }
    },
  };
});

let celular = true;
/** Nao lidas que o "banco" devolve. */
let naoLidas = 1;
vi.hoisted(() => {
  vi.stubGlobal("WebSocket", rede.SocketFalso);
});
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => celular }));
vi.mock("@/hooks/useAuth", () => {
  const auth = { user: { id: "u1", email: "a@b.com" }, signOut: () => {}, loading: false };
  return { useAuth: () => auth };
});

import { supabase } from "@/integrations/supabase/client";
import { BadgeDeNotificacoes } from "@/components/BadgeDeNotificacoes";
import { MobileHeader } from "@/components/MobileHeader";
import { MobileBottomNav } from "@/components/mobile/MobileBottomNav";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/hooks/useTheme";
import Notifications from "@/pages/Notifications";

const aviso = (id: string, titulo: string) => ({
  id,
  user_id: "u1",
  type: "kudos",
  title: titulo,
  message: "Time de vendas",
  data: {},
  read: false,
  created_at: new Date().toISOString(),
});

/** Como no App: o BadgeDeNotificacoes vem antes da cromia e da rota. */
function arvore(qc: QueryClient, rota: string, chave: string, filhos: ReactNode) {
  return (
    <StrictMode>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[rota]} key={chave}>
          <ThemeProvider>
            <AccessibilityProvider>
              <TooltipProvider>
                <BadgeDeNotificacoes />
                {filhos}
              </TooltipProvider>
            </AccessibilityProvider>
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>
  );
}

const novoCliente = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function montar(rota: string, filhos: ReactNode) {
  const qc = novoCliente();
  const tela = render(arvore(qc, rota, "1", filhos));
  return {
    ...tela,
    /** Como o `<Rotas key={location.key}>`: a arvore inteira remonta. */
    navegar: (destino: string, novosFilhos: ReactNode) =>
      tela.rerender(arvore(qc, destino, destino, novosFilhos)),
  };
}

const canaisInscritos = () => supabase.getChannels().filter((c) => c.state === "joined");

async function umaAssinatura() {
  await waitFor(() => {
    expect(rede.entradas.size).toBe(1);
    expect(canaisInscritos()).toHaveLength(1);
  });
}

beforeEach(() => {
  celular = true;
  naoLidas = 1;
  vi.stubGlobal("WebSocket", rede.SocketFalso);
  vi.stubGlobal("fetch", async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = String(entrada instanceof Request ? entrada.url : entrada);
    const json = (corpo: unknown, cabecalhos: Record<string, string> = {}) =>
      new Response(JSON.stringify(corpo), {
        status: 200,
        headers: { "content-type": "application/json", ...cabecalhos },
      });
    if (url.includes("/rest/v1/notifications")) {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { "content-range": `0-0/${naoLidas}` } });
      }
      return json([aviso("n-1", "Aviso antigo")]);
    }
    return json([]);
  });
});

afterEach(async () => {
  cleanup();
  await act(async () => {
    await supabase.removeAllChannels();
  });
  rede.entradas.clear();
  vi.unstubAllGlobals();
});

const sino = (n: number) => screen.findByRole("button", { name: `Notificações (${n} não lidas)` });

const celularComCabecalho = (
  <>
    <MobileHeader title="Loja" />
    <MobileBottomNav />
  </>
);

async function chegaAvisoNovo() {
  await act(async () => {
    rede.inserir(aviso("n-2", "Aviso em tempo real"));
  });
}

describe("uma unica assinatura de notificacoes por tela", () => {
  it("celular, pagina com cabecalho e barra: nao cai e recebe tempo real uma vez", async () => {
    const user = userEvent.setup();
    montar("/loja", celularComCabecalho);
    await sino(1);
    await umaAssinatura();

    await chegaAvisoNovo();
    await user.click(await sino(2));
    const painel = await screen.findByRole("dialog");
    expect(await within(painel).findAllByText("Aviso em tempo real")).toHaveLength(1);
  });

  it("celular, inicio (DashboardHeader + barra): abre o sino", async () => {
    const user = userEvent.setup();
    montar(
      "/",
      <>
        <DashboardHeader onMenuClick={() => {}} />
        <MobileBottomNav />
      </>,
    );
    await sino(1);
    await umaAssinatura();
    await user.click(await sino(1));
    expect(await screen.findByText("Aviso antigo")).toBeInTheDocument();
  });

  it("celular, tela sem sino (so a barra): continua assinando", async () => {
    naoLidas = 0;
    montar("/campanhas", <MobileBottomNav />);
    await umaAssinatura();
    const ponto = () => document.querySelector("#mobile-nav .bg-destructive");
    expect(ponto()).toBeNull();
    await chegaAvisoNovo();
    // O ponto de nao lidas da barra inferior acompanha.
    await waitFor(() => expect(ponto()).not.toBeNull());
  });

  it("desktop, inicio: abre o sino e recebe tempo real", async () => {
    celular = false;
    const user = userEvent.setup();
    montar("/", <DashboardHeader onMenuClick={() => {}} menuExpanded />);
    await user.click(await sino(1));
    expect(await screen.findByText("Aviso antigo")).toBeInTheDocument();
    await umaAssinatura();
    // A bolinha de "conectado" do sino segue o status do dono da assinatura.
    await waitFor(() =>
      expect(document.querySelector("[data-notifications-trigger] .bg-success")).not.toBeNull(),
    );

    await chegaAvisoNovo();
    expect(await screen.findByText("Aviso em tempo real")).toBeInTheDocument();
    expect(await screen.findByText("2 novas")).toBeInTheDocument();
  });

  it.each([
    ["desktop", false],
    ["celular", true],
  ])("%s, /notificacoes: nao cai e a lista recebe tempo real", async (_nome, ehCelular) => {
    celular = ehCelular;
    montar(
      "/notificacoes",
      <>
        <Notifications />
        {ehCelular && <MobileBottomNav />}
      </>,
    );
    expect(await screen.findByText("Aviso antigo")).toBeInTheDocument();
    await umaAssinatura();
    await chegaAvisoNovo();
    expect(await screen.findAllByText("Aviso em tempo real")).not.toHaveLength(0);
  });

  it("desktop, navegar com um unico sino: o tempo real nao se perde", async () => {
    celular = false;
    const cabecalho = <DashboardHeader onMenuClick={() => {}} menuExpanded />;
    const tela = montar("/", cabecalho);
    await sino(1);
    await umaAssinatura();

    tela.navegar("/?aba=1", cabecalho);
    await umaAssinatura();
    await chegaAvisoNovo();
    expect(await sino(2)).toBeInTheDocument();
  });

  it("depois de navegar (arvore remontada) o tempo real continua", async () => {
    const tela = montar("/loja", celularComCabecalho);
    await sino(1);
    await umaAssinatura();

    for (const destino of ["/trails", "/feed"]) {
      tela.navegar(destino, celularComCabecalho);
      await umaAssinatura();
    }
    await chegaAvisoNovo();
    expect(await sino(2)).toBeInTheDocument();
  });
});
