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
      // `comRegiaoPrincipal` e um HOC: o default export continua sendo componente.
      "react-refresh/only-export-components": [
        "error",
        { allowConstantExport: true, extraHOCs: ["comRegiaoPrincipal"] },
      ],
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
  // ------------------------------------------------------------------
  // Onda 10 (E147): trava o desenho na lingua do sistema de tokens.
  //
  // Antes disto nada barrava um agente de voltar a `bg-blue-500`, `#1a2b3c`,
  // `text-5xl` ou `font-black`: o padrao visual se perdia um pouco a cada PR.
  // As tres regras abaixo valem para qualquer string ou template do codigo de
  // tela; o passivo que ja existe esta em `eslint-suppressions.json`, igual as
  // demais regras — a baseline so encolhe (`--prune-suppressions`).
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: TEST_FILES,
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/blue-\\d{2,3}|red-\\d{2,3}|green-\\d{2,3}|yellow-\\d{2,3}|purple-\\d{2,3}|pink-\\d{2,3}|indigo-\\d{2,3}|teal-\\d{2,3}|orange-\\d{2,3}|amber-\\d{2,3}|lime-\\d{2,3}|emerald-\\d{2,3}|cyan-\\d{2,3}|sky-\\d{2,3}|violet-\\d{2,3}|fuchsia-\\d{2,3}|rose-\\d{2,3}/]",
          message: "Cor crua do Tailwind: use um token do tema (primary, success, warning, destructive...).",
        },
        {
          selector: "TemplateElement[value.raw=/blue-\\d{2,3}|red-\\d{2,3}|green-\\d{2,3}|yellow-\\d{2,3}|purple-\\d{2,3}|pink-\\d{2,3}|indigo-\\d{2,3}|teal-\\d{2,3}|orange-\\d{2,3}|amber-\\d{2,3}|lime-\\d{2,3}|emerald-\\d{2,3}|cyan-\\d{2,3}|sky-\\d{2,3}|violet-\\d{2,3}|fuchsia-\\d{2,3}|rose-\\d{2,3}/]",
          message: "Cor crua do Tailwind: use um token do tema (primary, success, warning, destructive...).",
        },
        {
          selector: "Literal[value=/#[0-9a-fA-F]{3,8}\\b/]",
          message: "Cor em hexadecimal: use um token do tema em vez de #hex.",
        },
        {
          selector: "TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}\\b/]",
          message: "Cor em hexadecimal: use um token do tema em vez de #hex.",
        },
        {
          selector: "Literal[value=/\\btext-(3|4|5|6|7|8|9)xl\\b/]",
          message: "Tamanho fora da escala tipografica: use text-display/text-title/text-heading ou text-2xl no maximo.",
        },
        {
          selector: "TemplateElement[value.raw=/\\btext-(3|4|5|6|7|8|9)xl\\b/]",
          message: "Tamanho fora da escala tipografica: use text-display/text-title/text-heading ou text-2xl no maximo.",
        },
        {
          selector: "Literal[value=/\\btext-\\[/]",
          message: "Tamanho arbitrario (text-[...]): use um degrau da escala tipografica.",
        },
        {
          selector: "TemplateElement[value.raw=/\\btext-\\[/]",
          message: "Tamanho arbitrario (text-[...]): use um degrau da escala tipografica.",
        },
        {
          selector: "Literal[value=/\\bfont-black\\b/]",
          message: "font-black nao existe na escala: use font-bold ou font-semibold.",
        },
        {
          selector: "TemplateElement[value.raw=/\\bfont-black\\b/]",
          message: "font-black nao existe na escala: use font-bold ou font-semibold.",
        },
        {
          selector: "Literal[value=/\\brounded-\\[/]",
          message: "Raio arbitrario (rounded-[...]): use os raios do tema (rounded-md, rounded-lg, rounded-xl).",
        },
        {
          selector: "TemplateElement[value.raw=/\\brounded-\\[/]",
          message: "Raio arbitrario (rounded-[...]): use os raios do tema (rounded-md, rounded-lg, rounded-xl).",
        },
        {
          selector: "Literal[value=/\\bshadow-\\[/]",
          message: "Sombra arbitraria (shadow-[...]): use as sombras do tema (shadow-sm, shadow-md, shadow-lg).",
        },
        {
          selector: "TemplateElement[value.raw=/\\bshadow-\\[/]",
          message: "Sombra arbitraria (shadow-[...]): use as sombras do tema (shadow-sm, shadow-md, shadow-lg).",
        },
        {
          selector: "Literal[value=/\\bz-\\[/]",
          message: "Camada arbitraria (z-[...]): use os degraus de z-index do tema.",
        },
        {
          selector: "TemplateElement[value.raw=/\\bz-\\[/]",
          message: "Camada arbitraria (z-[...]): use os degraus de z-index do tema.",
        },
      ],
    },
  },
);
