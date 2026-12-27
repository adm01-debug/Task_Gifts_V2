import { test, expect } from '@playwright/test';

test.describe('Autenticação e Proteção de Rotas 10/10', () => {
  test('redirecionamento de não autenticado para /auth', async ({ page }) => {
    // Garantir que não há sessão (limpar storage local também pois o Supabase usa localStorage)
    await page.goto('/auth');
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(() => sessionStorage.clear());
    
    await page.goto('/');
    // Deve redirecionar para /auth
    await page.waitForURL(/\/auth/);
    expect(page.url()).toContain('/auth');
  });

  test('página /auth exibe formulário de login', async ({ page }) => {
    await page.goto('/auth');
    const loginTitle = page.locator('h1, h2').filter({ hasText: 'Task Gifts' });
    await expect(loginTitle).toBeVisible();
    
    const emailInput = page.locator('input[type="email"]:visible').first();
    await expect(emailInput).toBeVisible();
    
    const passwordInput = page.locator('input[type="password"]');
    await expect(passwordInput).toBeVisible();
  });
  
  test('acesso à página de recuperar senha', async ({ page }) => {
    await page.goto('/forgot-password');
    const title = page.locator('text=Esqueceu sua senha?');
    await expect(title).toBeVisible();
  });
});

// Plano 190 n.166: link de redefinicao entregue pelo gestor, de ponta a ponta. A
// RPC e interceptada: o teste nao troca senha de ninguem nem depende do banco.
test.describe('Recuperação de senha', () => {
  // O service worker do PWA responderia antes do page.route.
  test.use({ serviceWorkers: 'block' });

  test('link com token chega ao formulário, salva a senha e mostra o sucesso', async ({ page }) => {
    const token = '00000000-0000-4000-8000-000000000166';
    const senha = 'Senha-Nova-166!';
    const chamadas: unknown[] = [];
    await page.route('**/rest/v1/rpc/reset_password_with_token', async (route) => {
      chamadas.push(route.request().postDataJSON());
      await route.fulfill({
        json: { success: true },
        headers: { 'access-control-allow-origin': '*' },
      });
    });

    await page.goto(`/reset-password?token=${token}`);
    await expect(page.getByRole('heading', { name: 'Criar nova senha' })).toBeVisible();
    await page.locator('input[name="password"]').fill(senha);
    await page.locator('input[name="confirmPassword"]').fill(senha);
    await page.getByRole('button', { name: 'Redefinir senha' }).click();

    await expect(page.getByRole('heading', { name: 'Senha Redefinida!' })).toBeVisible();
    expect(chamadas).toEqual([{ p_token: token, p_password: senha }]);
  });
});
