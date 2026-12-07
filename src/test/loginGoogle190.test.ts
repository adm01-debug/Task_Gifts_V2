import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isFunctionDeployed } from "@/lib/edgeAvailability";

/**
 * Etapa 190: o broker do Google (~oauth/initiate) so existe no host da Lovable.
 * Em producao (`curl -I https://task-gifts-v2.vercel.app/~oauth/initiate`) a
 * rota responde 200 text/html — o index.html do SPA —, entao o botao Google era
 * um botao morto que levava ao NotFound. O botao so pode aparecer sob o mesmo
 * guard do passkey.
 */
const auth = readFileSync(resolve(__dirname, "../pages/Auth.tsx"), "utf8");

describe("login Google escondido onde o broker nao existe (etapa 190)", () => {
  it("o botao Google esta dentro de um guard de disponibilidade", () => {
    const indice = auth.indexOf("<GoogleOAuthButton");
    expect(indice).toBeGreaterThan(-1);
    // o guard imediatamente anterior ao botao
    const antes = auth.slice(Math.max(0, indice - 400), indice);
    expect(antes).toContain('isFunctionDeployed("oauth-google")');
  });

  it("sem a flag publicada o botao nao aparece (nenhum botao morto no login)", () => {
    expect(isFunctionDeployed("oauth-google")).toBe(false);
  });
});
