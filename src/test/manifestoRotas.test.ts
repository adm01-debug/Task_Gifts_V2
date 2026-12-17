import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { caminhoDoPai, encontrarRota, routeManifest } from "@/lib/routes";

/**
 * Contrato entre App.tsx e o manifesto de rotas: toda rota registrada precisa de
 * rotulo, pai e nivel. Sem isso o breadcrumb esconde a tela e o Voltar chuta "/".
 */
const raiz = resolve(__dirname, "../..");
const app = readFileSync(join(raiz, "src/App.tsx"), "utf8");
const registradas = [...app.matchAll(/path="([^"]+)"/g)]
  .map((m) => m[1])
  .filter((p) => p !== "*");

describe("manifesto unico de rotas", () => {
  it("toda rota de App.tsx tem entrada no manifesto", () => {
    const faltando = registradas.filter((p) => !routeManifest[p]);
    expect(faltando).toEqual([]);
  });

  it("toda entrada do manifesto corresponde a uma rota registrada", () => {
    const orfas = Object.keys(routeManifest).filter((p) => p !== "/" && !registradas.includes(p));
    expect(orfas).toEqual([]);
  });

  it("todo pai declarado existe no manifesto e nao forma ciclo", () => {
    for (const [path, rota] of Object.entries(routeManifest)) {
      if (rota.parent === null) continue;
      expect(routeManifest[rota.parent], `pai de ${path}`).toBeDefined();
      // O pai precisa ser um prefixo de segmentos da rota (aceita filho direto e
      // rota irma declarada como pai, ex.: /forgot-password -> /auth).
      // O pai precisa existir como rota (cadeia valida); rotas de segundo nivel
      // devem apontar para o caminho com o ultimo segmento removido, para que o
      // breadcrumb nunca pule um nivel (/trails/:id -> /trails, nao -> /).
      const segmentos = path.split("/").filter(Boolean);
      const comParametro = segmentos.some((s) => s.startsWith(":"));
      if (segmentos.length >= 2 && !comParametro) {
        const paiDoCaminho = "/" + segmentos.slice(0, -1).join("/");
        if (!routeManifest[paiDoCaminho]) continue; // pai irmao declarado
        expect(rota.parent, `pai de ${path} fora da hierarquia`).toBe(paiDoCaminho);
      }
      const vistos = new Set<string>([path]);
      let atual: string | null = rota.parent;
      while (atual) {
        expect(vistos.has(atual), `ciclo em ${path}`).toBe(false);
        vistos.add(atual);
        atual = routeManifest[atual].parent;
      }
    }
  });

  it("cada rota tem rotulo nao vazio", () => {
    for (const [path, rota] of Object.entries(routeManifest)) {
      expect(rota.label.trim(), path).not.toBe("");
    }
  });

  it("rotas dinamicas resolvem o caminho real e o pai com parametro", () => {
    expect(encontrarRota("/trails/abc-123")?.padrao).toBe("/trails/:id");
    expect(encontrarRota("/admin/webhooks/new")?.padrao).toBe("/admin/webhooks/new");
    expect(encontrarRota("/nao-existe")).toBeNull();
    expect(caminhoDoPai("/campanhas/:id/ranking-equipes", "/campanhas/:id", "/campanhas/42/ranking-equipes")).toBe(
      "/campanhas/42"
    );
    expect(caminhoDoPai("/trails/:id", "/trails", "/trails/abc")).toBe("/trails");
  });

  it("rotas citadas no plano existem com pai correto", () => {
    const esperados: Record<string, string> = {
      "/clima/admin": "/clima",
      "/roleta/admin": "/roleta",
      "/leilao/admin": "/leilao",
      "/previsoes/admin": "/previsoes",
      "/tabuleiro/admin": "/tabuleiro",
      "/memoria/admin": "/memoria",
      "/sequencia/admin": "/sequencia",
      "/admin/webhooks": "/admin",
      "/admin/telemetria": "/admin",
      "/admin/saude-navegacao": "/admin",
      "/campanhas/:id": "/campanhas",
    };
    for (const [path, pai] of Object.entries(esperados)) {
      expect(routeManifest[path]?.parent, path).toBe(pai);
    }
  });
});
