import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const raiz = resolve(__dirname, "../..");
const app = readFileSync(resolve(raiz, "src/App.tsx"), "utf8");
const offline = readFileSync(resolve(raiz, "src/components/OfflineIndicator.tsx"), "utf8");

describe("avisos que o leitor de tela precisa ouvir", () => {
  it("a tela de carregamento de rota tem role e aria-live", () => {
    const bloco = app.slice(app.indexOf("function PageLoader()"), app.indexOf("function PageLoader()") + 600);
    expect(bloco).toMatch(/role="status"/);
    expect(bloco).toMatch(/aria-live="polite"/);
    expect(bloco).toMatch(/aria-label="Carregando a página"/);
  });

  it("o banner de offline se anuncia sozinho", () => {
    expect(offline).toMatch(/role="alert"/);
    expect(offline).toMatch(/aria-live="assertive"/);
  });
});

describe("instalação do PWA e aviso de rede no desktop", () => {
  it("NetworkStatusBar e PWAInstallPrompt não dependem mais de isMobile", () => {
    const bloco = app.slice(app.indexOf("function MobileGlobalComponents()"), app.indexOf("// Scroll restoration wrapper"));
    expect(bloco).not.toMatch(/if \(!isMobile\) return null;/);
    // a barra inferior e o FAB seguem só no celular
    expect(bloco).toMatch(/\{isMobile && !hideBottomNav && <MobileBottomNav \/>\}/);
    expect(bloco).toMatch(/\{isMobile && <ScrollToTopFABDaRota \/>\}/);
    // estes dois valem para todo mundo
    expect(bloco).toMatch(/\n\s*<NetworkStatusBar \/>/);
    expect(bloco).toMatch(/\n\s*<PWAInstallPrompt \/>/);
  });
});
