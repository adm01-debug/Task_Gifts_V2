import type { Page } from '@playwright/test';

/**
 * Apoio dos E2E autenticados.
 *
 * A conta de teste vem do ambiente (E2E_EMAIL / E2E_PASSWORD). Sem elas nada
 * autenticado roda: o spec inteiro se marca como `skip`, para PR de fork e do
 * Dependabot (que não recebem secrets) continuarem verdes.
 */
export const E2E_EMAIL = process.env.E2E_EMAIL;
export const E2E_PASSWORD = process.env.E2E_PASSWORD;
export const HAS_CREDENTIALS = Boolean(E2E_EMAIL && E2E_PASSWORD);

/** Preenche o formulário de `/auth` e espera a home autenticada. */
export async function entrar(page: Page, email: string, password: string) {
  await page.goto('/auth');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.fill('input[type="email"]:visible', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/$/, { timeout: 20000 });
}

/**
 * Encerra a sessão no servidor (revoga refresh token) além de limpar o
 * storage local — evita deixar sessões órfãs de teste em produção
 * (docs/agentes/banco.md: isolamento).
 */
export async function signOutFromServer(page: Page) {
  const creds = await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.includes('-auth-token')) {
        try {
          const parsed = JSON.parse(localStorage.getItem(key)!);
          return { accessToken: parsed.access_token ?? null, refreshToken: parsed.currentSession?.refresh_token ?? parsed.refresh_token ?? null };
        } catch {
          /* ignore */
        }
      }
    }
    return { accessToken: null, refreshToken: null };
  });
  const url = process.env.E2E_SUPABASE_URL ?? '';
  if (!creds.accessToken || !url || !process.env.E2E_SUPABASE_ANON_KEY) {
    throw new Error('signOutFromServer: falta access_token ou credenciais E2E_SUPABASE_URL/ANON_KEY');
  }
  const res = await fetch(`${url}/auth/v1/logout`, {
    method: 'POST',
    headers: {
      apikey: process.env.E2E_SUPABASE_ANON_KEY,
      authorization: `Bearer ${creds.accessToken}`,
    },
  });
  if (res.status !== 204 && res.status !== 200) {
    throw new Error(`signOutFromServer: logout respondeu HTTP ${res.status}`);
  }
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}
