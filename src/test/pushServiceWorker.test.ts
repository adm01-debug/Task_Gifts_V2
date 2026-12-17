import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Um escopo de service worker aceita um único script ativo. O registerSW.js do
 * vite-plugin-pwa registra /sw.js em "/" a cada carregamento de página, então
 * qualquer SW de push registrado à parte é substituído no reload seguinte e o
 * push morre em silêncio (a inscrição sobrevive no registration e a UI segue
 * dizendo que está ativa). Os handlers de push têm de viver dentro do SW do PWA.
 */
const raiz = resolve(__dirname, "../..");
const ler = (p: string) => readFileSync(resolve(raiz, p), "utf8");

describe("service worker de push", () => {
  it("o serviço de push não registra um service worker próprio", () => {
    const servico = ler("src/services/pushSubscriptionService.ts");
    expect(servico).not.toMatch(/serviceWorker\.register\(/);
    expect(servico).toMatch(/navigator\.serviceWorker\.ready/);
  });

  it("o SW do PWA importa os handlers de push", () => {
    expect(ler("vite.config.ts")).toMatch(/importScripts:\s*\["\/push-handlers\.js"\]/);
  });

  it("push-handlers.js tem push e notificationclick, sem install/activate", () => {
    const handlers = ler("public/push-handlers.js");
    expect(handlers).toMatch(/addEventListener\("push"/);
    expect(handlers).toMatch(/addEventListener\("notificationclick"/);
    expect(handlers).not.toMatch(/addEventListener\("install"/);
    expect(handlers).not.toMatch(/addEventListener\("activate"/);
  });

  it("public/ não tem outro service worker competindo pelo escopo", () => {
    const orfaos = readdirSync(resolve(raiz, "public")).filter((f) => /^(sw|push-sw|sw-push)\.js$/.test(f));
    expect(orfaos).toEqual([]);
  });
});
