import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ONBOARDING_STEPS } from '../../services/onboardingService';

/**
 * Atalhos e passos do onboarding navegam por string literal: uma rota em
 * portugues que nao existe em App.tsx cai no NotFound sem aviso do TypeScript.
 */
const paginas = (arquivo: string) =>
  readFileSync(resolve(process.cwd(), 'src', arquivo), 'utf8');

const rotasDeApp = new Set(
  [...paginas('App.tsx').matchAll(/<Route\s+path="([^"]+)"/g)].map((m) => m[1]),
);

describe('rotas usadas em navegacao por string', () => {
  it('cada passo do onboarding aponta para uma rota registrada no App', () => {
    const comRota = ONBOARDING_STEPS.filter((passo) => passo.route);
    expect(comRota.length).toBeGreaterThan(0);
    for (const passo of comRota) {
      expect(rotasDeApp, `passo ${passo.id} -> ${passo.route}`).toContain(passo.route);
    }
  });

  it('os atalhos da busca global apontam para rotas registradas no App', () => {
    const fonte = paginas('components/GlobalSearch.tsx');
    const atalhos = [...fonte.matchAll(/route: "(\/[^"]*)"/g)].map((m) => m[1]);
    expect(atalhos.length).toBeGreaterThan(0);
    for (const rota of atalhos) {
      expect(rotasDeApp.has(rota), `atalho ${rota}`).toBe(true);
    }
    const acoes = fonte.match(/const actionRoutes[^;]*;/)?.[0] ?? '';
    for (const [, rota] of acoes.matchAll(/: "(\/[^"]*)"/g)) {
      expect(rotasDeApp.has(rota), `acao recente ${rota}`).toBe(true);
    }
  });
});
