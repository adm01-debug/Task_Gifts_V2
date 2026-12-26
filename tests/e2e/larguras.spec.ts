import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { routeManifest } from '../../src/lib/routes';
import { E2E_EMAIL, E2E_PASSWORD, HAS_CREDENTIALS, entrar } from './_apoio/sessao';

/**
 * Etapa 149 do PLANO-150: nenhuma tela pode cortar conteudo no celular.
 *
 * A auditoria de design mediu 41 das 92 telas cortando conteudo em 375 px e
 * nenhuma verificacao acusou isso — o defeito so aparecia quando o colaborador
 * abria a tela no telefone. Aqui o manifesto de rotas (`src/lib/routes.ts`,
 * a mesma fonte do menu) e percorrido em 375, 1366 e 1920 px.
 */
const LARGURAS = [375, 1366, 1920];

/** Tela de trabalho: tem texto e nao pode passar da borda direita da janela. */
const ELEMENTO_COM_TEXTO = '*';

test.use({ trace: 'off' });

test.describe('Larguras — nada passa da janela', () => {
  test.skip(!HAS_CREDENTIALS, 'Sem conta de teste dedicada (E2E_EMAIL/E2E_PASSWORD)');

  const rotas = Object.keys(routeManifest);

  test('o manifesto traz as telas que precisam caber', () => {
    expect(rotas.length).toBeGreaterThan(40);
  });

  for (const largura of LARGURAS) {
    test(`em ${largura} px nenhuma tela estoura na horizontal`, async ({ page }) => {
      test.setTimeout(60_000 * Math.min(rotas.length, 6));
      await page.setViewportSize({ width: largura, height: 900 });
      await entrar(page, E2E_EMAIL!, E2E_PASSWORD!);

      const estouros: string[] = [];

      for (const rota of rotas) {
        await page.goto(rota);
        await page.waitForLoadState('domcontentloaded');

        const excedente = await page.evaluate((seletor) => {
          const janela = window.innerWidth;
          const achados: string[] = [];
          for (const elemento of Array.from(document.querySelectorAll(seletor))) {
            const texto = (elemento as HTMLElement).innerText?.trim();
            if (!texto) continue;
            const caixa = elemento.getBoundingClientRect();
            if (caixa.width === 0 || caixa.height === 0) continue;
            // 1 px de tolerancia: arredondamento de subpixel nao e corte.
            if (caixa.right > janela + 1) {
              achados.push(`${elemento.tagName.toLowerCase()}.${String(elemento.className).split(' ')[0]} +${Math.round(caixa.right - janela)}px`);
            }
          }
          return achados.slice(0, 5);
        }, ELEMENTO_COM_TEXTO);

        if (excedente.length > 0) estouros.push(`${rota}: ${excedente.join(', ')}`);
      }

      expect(estouros, `telas que passam da largura em ${largura} px`).toEqual([]);
    });
  }
});
