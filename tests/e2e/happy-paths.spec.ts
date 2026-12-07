import { test, expect } from '@playwright/test';
import { E2E_EMAIL, E2E_PASSWORD, HAS_CREDENTIALS, signOutFromServer } from './_apoio/sessao';

/**
 * Happy Paths E2E — passos autenticados informativos.
 *
 * Este spec é `continue-on-error` no CI: serve para diagnóstico, não para
 * bloquear merge. O gate autenticado bloqueante é `autenticado.spec.ts`
 * (etapa 179). Os testes 2–5 que existiam aqui só repetiam o redirecionamento
 * anônimo de `/profile`, `/trails`, `/loja` e `/conquistas`, já coberto por
 * `smoke.spec.ts` e `auth-flow.spec.ts`, e foram removidos.
 */

// Com credenciais reais, evita gravar a senha no trace do Playwright
// (artefato público do CI). Sem credenciais o trace continua para debug.
test.use({ trace: HAS_CREDENTIALS ? 'off' : 'on-first-retry' });

test.describe('Happy Paths - Task Gifts', () => {
  test('1. Fluxo de login redireciona para a dashboard', async ({ page }) => {
    await page.goto('/auth');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    test.skip(!HAS_CREDENTIALS, 'Sem conta de teste dedicada (E2E_EMAIL/E2E_PASSWORD)');

    await page.fill('input[type="email"]:visible', E2E_EMAIL!);
    await page.fill('input[type="password"]', E2E_PASSWORD!);
    await page.click('button[type="submit"]');

    await page.waitForURL(/\/$/, { timeout: 20000 });
    await expect(page).toHaveURL(/\/$/);

    // Encerra a sessao no servidor (sem fila orfa em producao)
    await signOutFromServer(page);
  });

  test('6. Login falho mostra erro e permanece em /auth', async ({ page }) => {
    test.skip(!HAS_CREDENTIALS, 'Sem conta de teste dedicada (E2E_EMAIL/E2E_PASSWORD)');

    // Email aleatorio evita herdar contagem de tentativas acumulada de
    // outras execucoes (lockout muda a mensagem de erro)
    const randomEmail = `nao.existe.${Date.now()}@taskgifts.internal`;

    await page.goto('/auth');
    await page.fill('input[type="email"]:visible', randomEmail);
    await page.fill('input[type="password"]', 'senha-errada-123');
    await page.click('button[type="submit"]');

    // O app mostra uma das 3 mensagens legitimas de credencial invalida
    await expect(page.locator('body')).toContainText(/incorretos|Credenciais incorretas|Conta bloqueada|bloqueada/i, { timeout: 15000 });
    await expect(page).toHaveURL(/\/auth/);
  });
});
