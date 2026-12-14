import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

// Mocks de teste são escritos às pressas e o `any` ali não vaza para o app.
const TEST_FILES = [
  "src/test/**",
  "src/tests/**",
  "src/stories/**",
  "src/**/__tests__/**",
  "src/**/*.test.{ts,tsx}",
  "src/**/*.spec.{ts,tsx}",
];

export default tseslint.config(
  {
    ignores: [
      "dist",
      // Relatório do vitest --coverage (lixo gerado, com `eslint-disable`
      // próprio que virava "problema" no lint).
      "coverage",
      // Gerado por `supabase gen types` — não é código escrito à mão;
      // regenerar a cada mudança de schema.
      "src/integrations/supabase/types.ts",
      // Edge Functions rodam em Deno (globals `Deno`, imports via URL esm.sh).
      // O lint abaixo assume browser/node; Deno tem seus próprios checks
      // (deno lint) e suites de teste dedicadas (_test.ts / *.test.ts).
      "supabase/functions/**",
      // Scripts utilitários de build (CJS/node) fora do app.
      "scripts/**",
      "bun.lock",
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["error", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
      // ------------------------------------------------------------------
      // Passivo de lint é "baseline", não contador global.
      //
      // Até 2026-12-15 o gate era `eslint . --max-warnings 1823`: um único
      // número somando todo o repositório. O passivo chegou a 1.807 e cada
      // warning nova de qualquer arquivo estourava o teto e derrubava a fila
      // de PRs inteira — sem indicar a linha culpada.
      //
      // Agora todas as regras são "error" e o passivo existente está em
      // `eslint-suppressions.json` (baseline por arquivo e por regra). O script
      // `lint` roda `--max-warnings 0`:
      //   - violação NOVA (arquivo novo ou contagem acima da baseline) → falha
      //     apontando arquivo e linha;
      //   - passivo antigo → suprimido, não bloqueia PR alheia.
      // Ao zerar um grupo, rode `bunx eslint . --prune-suppressions` e commite
      // o arquivo menor: a baseline só encolhe, nunca cresce.
      "react-hooks/set-state-in-effect": "error",
      "react-hooks/purity": "error",
      "react-hooks/refs": "error",
      "react-hooks/preserve-manual-memoization": "error",
      "react-hooks/static-components": "error",
      "react-hooks/immutability": "error",
      "react-hooks/use-memo": "error",
      "react-hooks/incompatible-library": "error",
      "react-hooks/exhaustive-deps": "error",
      // Onda 2 (2026-12-15): `any` explícito é ERRO em código de produção e
      // desligado em testes/Storybook. Antes era "warn" global: 1.508 dos 1.519
      // `any` viviam em arquivos de teste e o único efeito era empurrar o teto
      // de warnings para cima — o número global não dizia nada sobre produção e
      // uma warning alheia derrubava a fila inteira. Agora o `any` novo quebra
      // no arquivo e na linha que o introduziu, não no contador geral.
      "@typescript-eslint/no-explicit-any": "error",
      "no-useless-assignment": "error",
    },
  },
  {
    files: TEST_FILES,
    rules: { "@typescript-eslint/no-explicit-any": "off" },
  },
);
