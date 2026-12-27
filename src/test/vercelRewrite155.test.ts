import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 155: o rewrite do SPA pegava tudo fora de /assets/, então um arquivo
 * inexistente (ex.: /icon-192.png) respondia 200 com o HTML do app.
 */
const config = JSON.parse(readFileSync(resolve(__dirname, "../../vercel.json"), "utf8"));
const [spa] = config.rewrites as { source: string; destination: string }[];
const caiNoApp = (caminho: string) => new RegExp(`^${spa.source}$`).test(caminho);

describe("rewrite do SPA na Vercel (etapa 155)", () => {
  it("rota do app continua servindo o index.html", () => {
    for (const rota of [
      "/",
      "/auth",
      "/loja",
      "/campanhas/6f9619ff-8b86-d011-b42d-00cf4fc964ff/ranking-equipes",
      "/verificar/TG-2026.0001",
      "/admin/webhooks/new",
      "/~oauth/callback",
    ]) {
      expect(caiNoApp(rota), rota).toBe(true);
    }
  });

  it("arquivo estático inexistente não vira o HTML do app", () => {
    for (const arquivo of [
      "/icon-192.png",
      "/favicon-antigo.ico",
      "/push-sw.js",
      "/workbox-antigo.js",
      "/manifest.json",
      "/fontes/x.woff2",
      "/assets/Loja-antigo.js",
    ]) {
      expect(caiNoApp(arquivo), arquivo).toBe(false);
    }
  });
});
