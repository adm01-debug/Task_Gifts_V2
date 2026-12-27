import { defineConfig, devices } from '@playwright/test';

// Etapa 179: o relatório HTML e o trace gravam o valor digitado em cada `fill`
// (inclusive a senha), e o CI publica `playwright-report/` como artefato num
// repo público. Com a conta de teste no ambiente, o resultado sai só no log,
// onde o GitHub mascara os secrets.
const COM_CREDENCIAL = Boolean(process.env.E2E_EMAIL || process.env.E2E_PASSWORD);

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // 1 retry, nao 2: o segundo retry so escondia flake (teste passava na terceira
  // tentativa e a suite ficava verde com defeito real). Com trace no primeiro
  // retry a falha isolada continua aparecendo no log.
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: COM_CREDENCIAL ? 'list' : 'html',
  use: {
    // O E2E roda contra o BUILD servido pelo vite preview, não contra o dev
    // server: é o bundle que vai para produção (minificado, com o service
    // worker do PWA e o mesmo chunking), e qualquer quebra de build aparece
    // aqui em vez de só no deploy.
    baseURL: 'http://localhost:4173',
    trace: COM_CREDENCIAL ? 'off' : 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Loja, dashboard e swipe são usados no celular: toque e viewport
      // pequeno são outro caminho de CSS. Só o smoke roda no mobile para não
      // dobrar o tempo do E2E.
      name: 'smoke-mobile',
      testMatch: /e2e[\\/]smoke\.spec\.ts$/,
      use: { ...devices['Pixel 7'] },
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
