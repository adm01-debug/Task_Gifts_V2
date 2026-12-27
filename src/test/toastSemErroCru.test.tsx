/**
 * Etapa 87: nenhum aviso repete o `error.message` cru do Supabase/Postgres.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { getErrorMessage } from "@/lib/errorMessages";
import { useGamificationAppearance } from "@/hooks/useGamificationAppearance";

const avisoDeErro = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { error: avisoDeErro, success: vi.fn() } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/services/gamificationAppearanceService", () => ({
  gamificationAppearanceService: {
    listThemes: async () => [],
    listBadges: async () => [],
    listTitles: async () => [],
    listPessoas: async () => [],
    listAllUserTitles: async () => [],
    saveTheme: async () => {
      // Formato do supabase-js sem `throwOnError`: objeto puro, fora de `Error`.
      throw { code: "23514", message: 'new row for relation "game_themes" violates check constraint "game_themes_color_check"' };
    },
  },
}));

describe("getErrorMessage", () => {
  it("lê o `message` de um erro que não é instância de Error", () => {
    expect(getErrorMessage({ message: "Saldo insuficiente." })).toBe("Saldo insuficiente.");
  });

  it.each([
    ["invalid input syntax for type uuid: \"x\"", "Um dos campos está em formato inválido."],
    ["Could not find the function public.foo() in the schema cache", "Este recurso está indisponível no momento."],
    ["Edge Function returned a non-2xx status code", "O servidor não concluiu a operação. Tente novamente."],
    ["Auth session missing!", "Sua sessão expirou. Faça login novamente."],
  ])("traduz %s", (cru, traduzido) => {
    expect(getErrorMessage(new Error(cru))).toBe(traduzido);
  });

  it("preserva mensagem longa escrita em português de propósito", () => {
    const longa = "E-mail inválido para login por passkey. Corrija o endereço ou limpe o campo para escolher a conta no dispositivo.";
    expect(longa.length).toBeGreaterThan(100);
    expect(getErrorMessage(new Error(longa))).toBe(longa);
  });
});

describe("aviso do hook", () => {
  it("mostra a tradução, não o texto do Postgres", async () => {
    const client = new QueryClient();
    const { result } = renderHook(() => useGamificationAppearance(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });

    result.current.salvarTema.mutate({} as never);

    await waitFor(() => expect(avisoDeErro).toHaveBeenCalled());
    expect(avisoDeErro).toHaveBeenCalledWith("Não foi possível salvar o tema", {
      description: "Um dos valores informados não é aceito.",
    });
  });
});

/**
 * Varredura de todo o `src`: argumento de `toast`/`showMessage` que leva um
 * `.message` (direto ou por variável) sem passar pelo tradutor.
 */
function avisosCrus(arquivo: string): string[] {
  const fonte = ts.createSourceFile(arquivo, readFileSync(arquivo, "utf8"), ts.ScriptTarget.Latest, true);
  const tradutor = /^(getErrorMessage|mapAuthError)$/;

  // `condicao ? a : b` — a condição não vai para a tela, só os dois ramos.
  const visitar = (no: ts.Node, ver: (n: ts.Node) => void) => {
    if (ts.isCallExpression(no) && tradutor.test(no.expression.getText(fonte))) return;
    ver(no);
    if (ts.isConditionalExpression(no)) {
      visitar(no.whenTrue, ver);
      visitar(no.whenFalse, ver);
      return;
    }
    ts.forEachChild(no, (filho) => visitar(filho, ver));
  };
  const leMessage = (no: ts.Node) =>
    ts.isPropertyAccessExpression(no) && no.name.text === "message" && !/issues\[0\]/.test(no.getText(fonte));
  const temMessage = (no: ts.Node) => {
    let achou = false;
    visitar(no, (n) => { if (leMessage(n)) achou = true; });
    return achou;
  };

  const variaveis = new Map<string, ts.Node[]>();
  const coletar = (no: ts.Node) => {
    if (ts.isVariableDeclaration(no) && ts.isIdentifier(no.name) && no.initializer && !ts.isArrowFunction(no.initializer) && temMessage(no.initializer)) {
      let escopo: ts.Node = no;
      while (!ts.isBlock(escopo) && !ts.isSourceFile(escopo)) escopo = escopo.parent;
      variaveis.set(no.name.text, [...(variaveis.get(no.name.text) ?? []), escopo]);
    }
    ts.forEachChild(no, coletar);
  };
  coletar(fonte);

  const achados: string[] = [];
  const procurar = (no: ts.Node) => {
    if (ts.isCallExpression(no) && /^(toast(\.\w+)?|showMessage)$/.test(no.expression.getText(fonte))) {
      let cru = no.arguments.some(temMessage);
      for (const argumento of no.arguments) {
        visitar(argumento, (n) => {
          if (!ts.isIdentifier(n)) return;
          if ((variaveis.get(n.text) ?? []).some((e) => e.pos <= n.pos && n.end <= e.end)) cru = true;
        });
      }
      if (cru) achados.push(`${arquivo.split("/src/")[1]}:${fonte.getLineAndCharacterOfPosition(no.getStart()).line + 1}`);
    }
    ts.forEachChild(no, procurar);
  };
  procurar(fonte);
  return achados;
}

function fontes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(dir, entrada.name);
    if (entrada.isDirectory()) return ["test", "stories", "__tests__"].includes(entrada.name) ? [] : fontes(caminho);
    return /\.tsx?$/.test(entrada.name) && !/\.(test|stories)\./.test(entrada.name) ? [caminho] : [];
  });
}

describe("nenhum aviso com erro cru", () => {
  it("vale para todo o src", () => {
    const pendentes = [
      // O texto é o conteúdo da notificação, não um erro.
      "hooks/useNotifications.ts",
      // Arquivo em uso por outra PR aberta quando a etapa foi feita.
      "components/trails/TrailModuleEditor.tsx",
    ];
    const achados = fontes(resolve(process.cwd(), "src"))
      .flatMap(avisosCrus)
      .filter((achado) => !pendentes.some((p) => achado.startsWith(`${p}:`)));
    expect(achados).toEqual([]);
  }, 30_000);
});
