/**
 * Leitura do ambiente em tempo de chamada (etapa 192).
 *
 * `import.meta.env` é estático: `vi.stubEnv` depois do import não muda o que o
 * módulo já leu. Passar por esta função deixa o comportamento testável sem
 * duplicar a regra em cada boundary.
 */
export function envDeExecucao(): { dsn: string; dev: boolean } {
  return {
    dsn: (import.meta.env.VITE_SENTRY_DSN as string | undefined) ?? "",
    dev: Boolean(import.meta.env.DEV),
  };
}
