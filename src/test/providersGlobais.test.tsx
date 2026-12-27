// Etapas 29, 37, 83 e 95 com o Providers de verdade: o que depende de sessão,
// IP e banco vira passagem direta; a ordem e o QueryClient são os reais.
import { useContext, useEffect, type ReactNode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { MotionConfigContext } from "framer-motion";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const Passa = vi.hoisted(() => ({ children }: { children?: unknown }) => children as never);
const avisoDeErro = vi.hoisted(() => vi.fn());
const renovar = vi.hoisted(() => vi.fn(async () => true));

vi.mock("sonner", async (original) => {
  const real = await original<typeof import("sonner")>();
  return { ...real, toast: Object.assign(vi.fn(), real.toast, { error: avisoDeErro }) };
});
vi.mock("@/lib/sessaoExpirada", async (original) => ({
  ...(await original<typeof import("@/lib/sessaoExpirada")>()),
  renovarSessaoApos401: renovar,
}));
vi.mock("@/components/IpAccessGuard", () => ({ IpAccessGuard: Passa }));
vi.mock("@/hooks/useAuth", () => ({ AuthProvider: Passa, useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/components/rbac/RBACProvider", () => ({ RBACProvider: Passa }));
vi.mock("@/components/security/ReauthProvider", () => ({ ReauthProvider: Passa }));
vi.mock("@/contexts/GamificationContext", () => ({ GamificationProvider: Passa }));
vi.mock("@/contexts/AchievementNotificationContext", () => ({ AchievementNotificationProvider: Passa }));
vi.mock("@/components/theme/ThemeInjector", () => ({ ThemeInjector: () => null }));

import { Providers } from "@/components/Providers";

let cliente: QueryClient;
const guardarCliente = (c: QueryClient) => {
  cliente = c;
};
const Cliente = () => {
  const c = useQueryClient();
  useEffect(() => guardarCliente(c), [c]);
  return null;
};

const montar = (filho: ReactNode) =>
  render(
    <Providers>
      <Cliente />
      {filho}
    </Providers>,
  );

function Consulta({ chave, buscar }: { chave: string; buscar: () => Promise<string> }) {
  const { data, isError } = useQuery({ queryKey: [chave], queryFn: buscar, retry: false });
  return <p>{data ?? (isError ? "falhou" : "carregando")}</p>;
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  // Sem o canal entre abas: nesta árvore o aviso publicado volta para a própria
  // aba e refaz a busca em laço, escondendo o que cada caso quer medir.
  vi.stubGlobal("BroadcastChannel", undefined);
});

describe("Providers", () => {
  it("o toggle 'reduzir animações' chega ao MotionConfig (etapa 95)", () => {
    localStorage.setItem("accessibility-settings", JSON.stringify({ reducedMotion: true }));
    const Sonda = () => <p>movimento:{useContext(MotionConfigContext).reducedMotion}</p>;
    montar(<Sonda />);
    expect(screen.getByText("movimento:always")).toBeInTheDocument();
  });

  it("refetch que falha com dado em cache avisa; a primeira carga não (etapa 83)", async () => {
    const primeira = vi.fn().mockRejectedValue(new Error("x"));
    montar(<Consulta chave="primeira-carga" buscar={primeira} />);
    await screen.findByText("falhou");
    expect(avisoDeErro).not.toHaveBeenCalled();

    const buscar = vi.fn().mockResolvedValueOnce("saldo 10").mockRejectedValue(new Error("x"));
    montar(<Consulta chave="com-cache" buscar={buscar} />);
    await screen.findByText("saldo 10");
    await act(async () => {
      await cliente.refetchQueries({ queryKey: ["com-cache"] });
    });
    expect(avisoDeErro).toHaveBeenCalledWith("Não foi possível atualizar os dados.", { id: "erro-atualizar-dados" });
    expect(screen.getByText("saldo 10")).toBeInTheDocument();
  });

  it("JWT vencido numa query aciona o tratamento de sessão (etapa 29)", async () => {
    const buscar = vi.fn().mockRejectedValue({ code: "PGRST301", message: "JWT expired" });
    montar(<Consulta chave="jwt-vencido" buscar={buscar} />);
    await screen.findByText("falhou");
    expect(renovar).toHaveBeenCalledTimes(1);
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it("ao voltar online refaz mesmo o dado dentro do staleTime (etapa 37)", async () => {
    const buscar = vi.fn().mockResolvedValue("ranking");
    montar(<Consulta chave="ranking" buscar={buscar} />);
    await screen.findByText("ranking");

    const conexao = (online: boolean) => {
      Object.defineProperty(navigator, "onLine", { configurable: true, value: online });
      act(() => {
        window.dispatchEvent(new Event(online ? "online" : "offline"));
      });
    };
    conexao(false);
    conexao(true);

    await waitFor(() => expect(buscar).toHaveBeenCalledTimes(2));
  });
});
