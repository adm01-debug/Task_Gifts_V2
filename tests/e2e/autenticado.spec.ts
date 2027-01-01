import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { E2E_EMAIL, E2E_PASSWORD, HAS_CREDENTIALS, entrar, signOutFromServer } from './_apoio/sessao';

/**
 * Gate autenticado (etapa 179).
 *
 * O gate antigo (`smoke.spec.ts` + `auth-flow.spec.ts`) só cobria rota anônima:
 * uma tela branca DEPOIS do login passava com CI verde, porque o único spec
 * autenticado (`happy-paths.spec.ts`) é `continue-on-error`.
 *
 * Aqui, quando existe conta de teste, o passo do CI é bloqueante: login de
 * verdade, home com o bloco de estatísticas, loja e trilhas renderizando, e
 * nenhum erro de JavaScript não capturado em todo o caminho.
 *
 * Só afirma o que existe sem depender de edge function (allowlist vazia em PR):
 * as telas buscam dados por tabela sob RLS, e os widgets que exigiriam função
 * publicada ficam de fora para este gate falhar apenas por regressão do PR.
 */

// Com credenciais reais, evita gravar a senha no trace do Playwright
// (artefato público do CI). Sem credenciais o spec é pulado, então o trace
// irrelevante continua ligado.
test.use({ trace: HAS_CREDENTIALS ? 'off' : 'on-first-retry' });

/** Erros de JS não capturados: a assinatura da "tela branca" que se quer pegar. */
function coletarErrosDeJs(page: Page) {
  const erros: string[] = [];
  page.on('pageerror', (erro) => erros.push(String(erro)));
  return erros;
}

/**
 * Titulo aparece antes das consultas terminarem: enquanto carrega ha skeletons
 * (animate-pulse). Espera os skeletons da area sumirem, para que o erro de JS
 * na renderizacao dos dados aconteca antes de sair da tela e conferir os erros.
 * Em /ponto a espera e pelo botao do "Registro de hoje": o card "Ponto do time"
 * (so admin/manager) carrega junto e pode ficar esperando a checagem de papel.
 */
async function esperarTelaCarregada(page: Page, area: ReturnType<Page['locator']>) {
  await expect(area.locator('.animate-pulse')).toHaveCount(0, { timeout: 20000 });
}

test.describe('Autenticado - Task Gifts', () => {
  test.skip(!HAS_CREDENTIALS, 'Sem conta de teste dedicada (E2E_EMAIL/E2E_PASSWORD)');

  test('login abre o dashboard, a loja e as trilhas sem quebrar o JS', async ({ page }) => {
    test.setTimeout(90_000);
    const erros = coletarErrosDeJs(page);

    await entrar(page, E2E_EMAIL!, E2E_PASSWORD!);
    await expect(page.getByRole('region', { name: 'Estatísticas do usuário' })).toBeVisible({ timeout: 20000 });

    await page.goto('/loja');
    await expect(page).toHaveURL(/\/loja$/);
    await expect(page.getByRole('heading', { name: 'Loja' }).first()).toBeVisible();

    await page.goto('/trails');
    await expect(page).toHaveURL(/\/trails$/);
    await expect(page.getByRole('heading', { name: 'Trilhas de conhecimento' }).first()).toBeVisible();

    await expect
      .poll(() => erros, { message: 'erro de JavaScript não capturado nas rotas autenticadas' })
      .toEqual([]);

    await signOutFromServer(page);
  });

  /**
   * E513: mission, points, shop and report checked logged in. The gate above
   * only opened the dashboard, the shop and the trails; a broken screen on
   * /minhas-missoes or /ponto (an empty page or an unhandled error) passed
   * green. Every screen here is read by table under RLS, so the test does not
   * depend on a published edge function.
   */
  test('abre minhas missoes, ponto, a loja e o meu painel sem erro de JS', async ({ page }) => {
    test.setTimeout(120_000);
    const erros = coletarErrosDeJs(page);

    await entrar(page, E2E_EMAIL!, E2E_PASSWORD!);
    try {
      await page.goto('/minhas-missoes');
      await expect(page).toHaveURL(/\/minhas-missoes$/);
      await expect(page.getByRole('heading', { name: 'Minhas missões' }).first()).toBeVisible({ timeout: 20000 });
      await esperarTelaCarregada(page, page.locator('main'));

      await page.goto('/ponto');
      await expect(page).toHaveURL(/\/ponto$/);
      await expect(page.getByRole('heading', { name: 'Controle de ponto' }).first()).toBeVisible({ timeout: 20000 });
      // O card "Ponto do time" (so admin/manager) carrega junto e nao faz parte desta tela; o botao de entrada so aparece quando o "Registro de hoje" terminou.
      await expect(page.getByRole('button', { name: /Registrar (entrada|saída)/ }).first()).toBeVisible({ timeout: 20000 });

      await page.goto('/loja');
      await expect(page).toHaveURL(/\/loja$/);
      await expect(page.getByRole('heading', { name: 'Loja' }).first()).toBeVisible({ timeout: 20000 });
      await esperarTelaCarregada(page, page.locator('main'));

      await page.goto('/');
      await expect(page.getByRole('region', { name: 'Estatísticas do usuário' })).toBeVisible({ timeout: 20000 });

      await expect
        .poll(() => erros, { message: 'erro de JavaScript nao capturado em missoes, ponto, loja ou painel' })
        .toEqual([]);
    } finally {
      // Logout tambem no caminho de falha: nao deixa sessao de teste orfa no
      // servidor. Se o logout falhar, o erro dele sobe se o teste passou.
      await signOutFromServer(page);
    }
  });
});
