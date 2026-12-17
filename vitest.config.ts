import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import { readdirSync } from "node:fs";
import path from "path";

// Mesma lista que o `vite.config.ts` injeta no bundle: as pastas de
// `supabase/functions` que o deploy publica. Sem ela, `isFunctionDeployed`
// ficaria sem a fonte de verdade nos testes.
const EDGES_DEPLOYADAS = readdirSync(path.resolve(__dirname, "supabase/functions"), {
  withFileTypes: true,
})
  .filter((entrada) => entrada.isDirectory() && !entrada.name.startsWith("_"))
  .map((entrada) => entrada.name)
  .sort();

export default defineConfig({
  define: {
    __EDGES_DEPLOYADAS__: JSON.stringify(EDGES_DEPLOYADAS),
  },
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: [
      "src/**/*.{test,spec}.{ts,tsx}",
      // Testes de contrato das edge functions (schemas zod puros, sem Deno) — ver
      // supabase/functions/_shared/contracts/README.md. Sufixo .spec.ts de propósito: o
      // workflow deno.yml roda `deno test` em todo *test.ts de supabase/functions.
      "supabase/functions/**/*.contract.spec.ts",
    ],
    testTimeout: 60000,
    hookTimeout: 30000,
    // vmThreads: reutiliza o worker por arquivo de teste (mantém isolamento
    // por arquivo mas evita criar uma nova instância de jsdom a cada test file).
    // Reduz o tempo de setup de ~65% para ~20-30% do total.
    pool: "vmThreads",
    // Coverage (usado em test:ci). Threshold calculado com base na cobertura
    // medida no primeiro run — subir progressivamente a cada Sprint.
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "json-summary"],
      reportsDirectory: "./coverage",
      // Sem `include`, o v8 só conta arquivo que algum teste importou: o número
      // mede a cobertura DO QUE JÁ É TESTADO, não a do projeto. Arquivo sem
      // teste nenhum simplesmente não aparecia na conta.
      include: ["src/**/*.{ts,tsx}", "supabase/functions/**/*.ts"],
      // Exclui arquivos gerados, tipos e arquivos de configuração
      exclude: [
        "src/integrations/supabase/types.ts",
        "src/**/*.stories.*",
        "src/**/*.d.ts",
        "src/test/**",
        "src/tests/**",
        "supabase/functions/**/*_test.ts",
        "supabase/functions/**/_fixtures/**",
        // Entrypoints Deno das edge functions: o remap do v8 os le como JS puro e
        // 9 deles quebram no parse (avisos "Failed to parse" no log da CI), sendo
        // descartados da conta sem aviso. Eles nunca rodam sob o vitest ? o teste
        // deles e `deno test` (workflow deno.yml). `_shared/**` continua medido,
        // porque tem teste de contrato em Node.
        "supabase/functions/*/index.ts",
      ],
      // Piso real do projeto inteiro, medido com o `include` acima. Desde
      // 2026-12-15 os entrypoints Deno (`supabase/functions/*/index.ts`) saem da
      // conta: medido depois da exclusao, 50.83 / 43.90 / 39.56 / 51.97 (antes
      // 49.79 / 43.11 / 39.32 / 50.84 com 9 arquivos descartados no parse).
      // Catraca: so sobe, nunca desce.
      thresholds: {
        statements: 46,
        branches: 40,
        functions: 35,
        lines: 47,
      },
    },
  },
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname, "./src") },
      // As edge functions importam o zod v3 fixado em deno.land; no Node o mesmo
      // especificador resolve para o subpath `zod/v3` do pacote zod@4 já instalado.
      { find: "https://deno.land/x/zod@v3.25/mod.ts", replacement: "zod/v3" },
      // O modulo virtual do VitePWA (registerType "prompt", etapa 61) nao
      // existe sem o plugin: o stub evita "Failed to resolve import".
      {
        find: /^virtual:pwa-register(\/react)?$/,
        replacement: path.resolve(__dirname, "./src/test/stubs/pwaRegister.ts"),
      },
    ],
  },
});
