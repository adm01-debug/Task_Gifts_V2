import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Guarda da primeira tela: nenhuma lib pesada pode voltar a ter chunk manual.
 *
 * Agrupar recharts/jspdf à mão criava uma aresta ESTÁTICA do entry para o chunk
 * inteiro — o rolldown põe módulos compartilhados (entre eles o `__vitePreload`,
 * exigido por todo import dinâmico) dentro de um dos chunks manuais, e o
 * `index.html` nascia com `<link rel="modulepreload">` para `charts` (508 kB) e
 * `pdf` (811 kB). Medido no build deste repo: 3.245.952 B pré-carregados com os
 * grupos contra 2.332.968 B sem eles (-912.984 B, -28%), por +4.467 B no total do
 * `dist/assets` (+0,06%).
 *
 * O teste lê a função real de `vite.config.ts` em vez de casar texto: assim ele
 * continua valendo se os `Set` forem renomeados.
 */

const LIBS_PESADAS = [
  "recharts",
  "victory-vendor",
  "react-smooth",
  "jspdf",
  "jspdf-autotable",
  "html2canvas",
  "canvg",
  "dompurify",
];

function manualChunksDoRepo(): (id: string) => string | undefined {
  const fonte = readFileSync(resolve(process.cwd(), "vite.config.ts"), "utf-8");
  // Recorta o corpo de `manualChunks(id: string) { … }` e o avalia isolado, com
  // os `Set` de pacotes que ele usa. Importar o config inteiro arrastaria o
  // plugin de PWA e o de React para dentro do vitest.
  const inicio = fonte.indexOf("manualChunks(id: string) {");
  expect(inicio, "vite.config.ts precisa ter manualChunks(id: string)").toBeGreaterThan(-1);
  let profundidade = 0;
  let fim = -1;
  for (let i = fonte.indexOf("{", inicio); i < fonte.length; i += 1) {
    if (fonte[i] === "{") profundidade += 1;
    else if (fonte[i] === "}") {
      profundidade -= 1;
      if (profundidade === 0) {
        fim = i + 1;
        break;
      }
    }
  }
  expect(fim, "não achei o fim do corpo de manualChunks").toBeGreaterThan(inicio);
  const corpo = fonte.slice(fonte.indexOf("{", inicio), fim);

  const sets = [...fonte.matchAll(/const (PACOTES_[A-Z]+) = new Set\(([\s\S]*?)\);/g)]
    .map(([, nome, conteudo]) => `const ${nome} = new Set(${conteudo});`)
    .join("\n");

  return new Function(`${sets}\nreturn function (id) ${corpo.replace(/: string/g, "")};`)() as (
    id: string,
  ) => string | undefined;
}

const emNodeModules = (pkg: string) => `/home/app/node_modules/${pkg}/dist/index.js`;

describe("primeira tela não carrega lib de gráfico nem de PDF", () => {
  const manualChunks = manualChunksDoRepo();

  it.each(LIBS_PESADAS)("%s não tem chunk manual (cairia no modulepreload do entry)", (pkg) => {
    const chunk = manualChunks(emNodeModules(pkg));
    expect(chunk).not.toBe("charts");
    expect(chunk).not.toBe("pdf");
    // O catch-all por pacote continua valendo: cada lib fica no seu
    // `vendor-<pacote>`, carregado só pela rota que a importa.
    expect(chunk).toMatch(/^vendor-/);
  });

  it("os grupos que a primeira tela realmente usa seguem de pé", () => {
    expect(manualChunks(emNodeModules("react-dom"))).toBe("react");
    expect(manualChunks(emNodeModules("@radix-ui/react-dialog"))).toBe("radix");
    expect(manualChunks(emNodeModules("@tanstack/react-query"))).toBe("query");
    expect(manualChunks(emNodeModules("@supabase/supabase-js"))).toBe("supabase");
    expect(manualChunks(emNodeModules("lucide-react"))).toBe("ui");
    expect(manualChunks(emNodeModules("exceljs"))).toBe("excel");
  });

  it("código do próprio app não entra em chunk manual", () => {
    expect(manualChunks("/home/app/src/pages/AdminTelemetria.tsx")).toBeUndefined();
  });
});
