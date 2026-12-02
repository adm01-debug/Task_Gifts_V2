import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    // O E2E roda contra o BUILD servido pelo vite preview, não contra o dev
    // server: é o bundle que vai para produção (minificado, com o service
    // worker do PWA e o mesmo chunking), e qualquer quebra de build aparece
    // aqui em vez de só no deploy.
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    // No CI o build já rodou no passo anterior (falha de build aparece como
    // falha de build, não como E2E vermelho). Localmente, constrói antes de
    // servir. O host vai explícito porque vite.config usa "::" e nem todo
    // ambiente aceita IPv6.
    command: process.env.CI
      ? 'bun run preview -- --host 127.0.0.1 --port 4173 --strictPort'
      : 'bun run build && bun run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    // O build leva ~1 min no runner; o default de 60s derruba o E2E antes de
    // o servidor subir.
    timeout: 180_000,
  },
});
