import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
}));

function arquivosTsx(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(dir, entrada.name);
    if (entrada.isDirectory()) return arquivosTsx(caminho);
    return /\.tsx$/.test(entrada.name) ? [caminho] : [];
  });
}

describe("carregamento padronizado", () => {
  const raiz = resolve(process.cwd(), "src");

  it("nenhum Loader2 do lucide fora do ui/", () => {
    const infratores = arquivosTsx(raiz)
      .filter((arquivo) => !arquivo.replace(/\\/g, "/").includes("/ui/"))
      .filter((arquivo) => {
        const codigo = readFileSync(arquivo, "utf8");
        if (/\/test\/|\/stories\//.test(arquivo.replace(/\\/g, "/"))) return false;
        if (arquivo.endsWith("components/mobile/NetworkStatusBar.tsx")) return false;
        return /\bLoader2\b/.test(codigo);
      })
      .map((arquivo) => arquivo.slice(raiz.length + 1));
    expect(infratores).toEqual([]);
  });

  it("roda de carregamento sai do Spinner, nunca de div/borda manual", () => {
    const infratores = arquivosTsx(raiz)
      .filter((arquivo) => !arquivo.replace(/\\/g, "/").includes("/ui/"))
      .filter((arquivo) => !arquivo.includes("/stories/"))
      .filter((arquivo) => !arquivo.endsWith("components/MobilePullToRefresh.tsx"))
      .filter((arquivo) => /<(div|span)[^>]*animate-spin/.test(readFileSync(arquivo, "utf8")))
      .map((arquivo) => arquivo.slice(raiz.length + 1));
    expect(infratores).toEqual([]);
  });

  it("reticencias de carregamento usam o caractere unico", () => {
    const alvos = /(Carregando|Enviando|Criando|Salvando|Atualizando|Processando|Resgatando|Sincronizando|Importando|Gerando|Validando|Aguarde)\.\.\./;
    const infratores = arquivosTsx(raiz)
      .filter((arquivo) => !arquivo.includes("/stories/"))
      .filter((arquivo) => alvos.test(readFileSync(arquivo, "utf8")))
      .map((arquivo) => arquivo.slice(raiz.length + 1));
    expect(infratores).toEqual([]);
  });
});
