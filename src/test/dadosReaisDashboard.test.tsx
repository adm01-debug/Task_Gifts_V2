import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ler = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf8");

/**
 * O rodapé e o cabeçalho do dashboard exibiam números inventados como se fossem
 * telemetria real: "Latency: 12ms", "Security: Max", "Systems online" e
 * "Engine v4.2.0" fixos no rodapé; `streak={7}` fixo no cabeçalho.
 */
describe("dashboard sem telemetria fabricada", () => {
  it("o rodapé não inventa latência, segurança nem versão", () => {
    const fonte = ler("src/components/dashboard/DashboardFooter.tsx");
    expect(fonte).not.toContain("Latency: 12ms");
    expect(fonte).not.toContain("Security: Max");
    expect(fonte).not.toContain("Engine v4.2.0");
    expect(fonte).toContain("VITE_APP_VERSION");
  });

  it("o cabeçalho usa o streak do perfil atual", () => {
    const fonte = ler("src/components/dashboard/DashboardHeader.tsx");
    expect(fonte).not.toContain("streak={7}");
    expect(fonte).toContain("perfilAtual?.streak");
  });
});
