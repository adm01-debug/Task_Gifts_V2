import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * O manifest declarava tamanho e tipo que não batiam com os arquivos:
 * pwa-192x192.png era um PNG de 1024x1024 com 935 KB e pwa-512x512.png era
 * um JPEG com extensão .png. O Android usa o tamanho declarado para escolher
 * o ícone, então baixava quase 1 MB para desenhar 192 pixels.
 */
const raiz = resolve(__dirname, "../..");
const vite = readFileSync(resolve(raiz, "vite.config.ts"), "utf8");

/** Lê largura/altura e assinatura direto do cabeçalho do arquivo. */
function infoPng(caminho: string) {
  const buf = readFileSync(resolve(raiz, caminho));
  const png = buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
  return { png, largura: buf.readUInt32BE(16), altura: buf.readUInt32BE(20), bytes: statSync(resolve(raiz, caminho)).size };
}

describe("ícones do manifest PWA", () => {
  it("pwa-192x192.png é PNG, tem 192x192 de verdade e não pesa como um 1024", () => {
    const i = infoPng("public/pwa-192x192.png");
    expect(i.png).toBe(true);
    expect([i.largura, i.altura]).toEqual([192, 192]);
    expect(i.bytes).toBeLessThan(20_000);
  });

  it("pwa-512x512.png é PNG de verdade (era JPEG renomeado) e tem 512x512", () => {
    const i = infoPng("public/pwa-512x512.png");
    expect(i.png).toBe(true);
    expect([i.largura, i.altura]).toEqual([512, 512]);
  });

  it("existe um ícone maskable próprio, não o mesmo arquivo do 'any'", () => {
    const i = infoPng("public/pwa-maskable-512x512.png");
    expect([i.largura, i.altura]).toEqual([512, 512]);
    expect(vite).toMatch(/src: "\/pwa-maskable-512x512\.png",\s*\n\s*sizes: "512x512",\s*\n\s*type: "image\/png",\s*\n\s*purpose: "maskable"/);
    expect(vite).not.toMatch(/purpose: "any maskable"/);
  });

  it("manifest não trava a orientação e declara id/lang", () => {
    expect(vite).toMatch(/orientation: "any"/);
    expect(vite).toMatch(/id: "\/"/);
    expect(vite).toMatch(/lang: "pt-BR"/);
  });

  it("favicon.ico não entra nos ícones do manifest (segue no <link rel=icon>)", () => {
    const icones = /icons: \[([\s\S]*?)\n {8}\],/.exec(vite)?.[1];
    expect(icones).toContain("/pwa-192x192.png");
    expect(icones).not.toContain("favicon.ico");
    const html = readFileSync(resolve(raiz, "index.html"), "utf8");
    expect(html).toMatch(/<link rel="icon"[^>]*href="\/favicon\.ico"/);
  });

  it("index.html não declara o ícone 192 como se fosse 180x180", () => {
    const html = readFileSync(resolve(raiz, "index.html"), "utf8");
    expect(html).not.toMatch(/sizes="180x180"/);
    expect(html).toMatch(/<link rel="apple-touch-icon" href="\/pwa-192x192\.png" \/>/);
  });

  it("theme_color do manifest é o mesmo do index.html", () => {
    const html = readFileSync(resolve(raiz, "index.html"), "utf8");
    const noHtml = /<meta name="theme-color" content="([^"]+)"/.exec(html)?.[1];
    const noManifest = /theme_color: "([^"]+)"/.exec(vite)?.[1];
    expect(noManifest).toBe(noHtml);
  });
});
